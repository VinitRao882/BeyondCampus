"""Job applications are private, independent records; stage is derived from review state."""
import json
import sqlite3
from uuid import uuid4

from fastapi import Depends, HTTPException
from pydantic import BaseModel, Field, field_validator
from postgrest.exceptions import APIError

from . import rounds
from .auth import AuthUser, require_roles
from .store import _utc_now


class JobCreate(BaseModel):
    taskId: str = Field(min_length=3, max_length=64)
    title: str = Field(min_length=3, max_length=160)
    description: str = Field(min_length=10, max_length=2000)

    @field_validator("title", "description", mode="before")
    @classmethod
    def trim(cls, value):
        return value.strip() if isinstance(value, str) else value


def _table_rows(store, table, **filters):
    if store.backend_name == "supabase":
        # Fetch all pages with stable ordering; no client-visible storage keys.
        result = []
        offset = 0
        while True:
            query = store.client.table(table).select("*")
            for key, value in filters.items():
                query = query.eq(key, value)
            query = query.order("created_at").order("id" if table == "jobs" else "job_id")
            if table == "applications":
                query = query.order("candidate_key")
            try:
                page = query.range(offset, offset + 199).execute().data or []
            except APIError as exc:
                raise HTTPException(503, "Job storage is unavailable") from exc
            result.extend(page)
            if len(page) < 200:
                return result
            offset += 200
    with store._connect() as conn:
        where = " and ".join(key + "=?" for key in filters)
        sql = "select * from " + table + (" where " + where if where else "") + " order by created_at, " + ("id" if table == "jobs" else "job_id")
        return [dict(row) for row in conn.execute(sql, list(filters.values()))]


def by_id(store, job_id):
    records = _table_rows(store, "jobs", id=job_id)
    if not records:
        raise HTTPException(404, "Job not found")
    return records[0]


def owned_job(store, job_id, user):
    job = by_id(store, job_id)
    if job["recruiter_id"] != user.id:
        raise HTTPException(404, "Job not found")
    return job


def task_owner(task):
    return (task.get("recruiterInfo") or {}).get("recruiterUserId")


def has_task_submission(store, task_id, conn=None):
    """Look for persisted attempts predating the round reservation guard."""
    if store.backend_name == "supabase":
        try:
            return bool(store.client.table("submissions").select("id").eq("task_id", task_id).limit(1).execute().data)
        except APIError as exc:
            raise HTTPException(503, "Assessment storage is unavailable") from exc
    if conn is not None:
        return bool(conn.execute("select 1 from submissions where json_extract(payload,'$.taskId')=? limit 1", (task_id,)).fetchone())
    with store._connect() as connection:
        return has_task_submission(store, task_id, connection)


def has_linked_jobs(store, owner=None, job_id=None):
    """One indexed existence check. A pre-jobs database may lack the table."""
    filters = {k: v for k, v in {"recruiter_id": owner, "id": job_id}.items() if v is not None}
    if store.backend_name == "supabase":
        query = store.client.table("jobs").select("id")
        for key, value in filters.items():
            query = query.eq(key, value)
        try:
            return bool(query.limit(1).execute().data)
        except APIError as exc:
            # Only missing relation/schema-cache errors indicate an uninstalled
            # optional migration. Permission/network errors must fail closed.
            if exc.code in {"42P01", "PGRST205"}:
                # A stale PostgREST schema cache must not hide existing jobs
                # (especially from the candidate role-change guard).
                try:
                    markers = store.client.table("recruitment_rounds").select("id").filter(
                        "payload->>jobId", "not.is", "null").limit(1).execute().data
                except APIError as marker_error:
                    raise HTTPException(503, "Job storage is unavailable") from marker_error
                if not markers:
                    return False
            raise HTTPException(503, "Job storage is unavailable") from exc
    with store._connect() as conn:
        where = " and ".join(key + "=?" for key in filters)
        return bool(conn.execute("select 1 from jobs" + (" where " + where if where else "") + " limit 1",
                                 list(filters.values())).fetchone())


def authorize_attempt(store, task, key):
    """Only immutable job-only drafts can be attached; no candidate writes a reservation."""
    if not task_owner(task) and not task.get("jobOnly"):
        return
    state = rounds.read_round(store, task["id"])[1]
    if task.get("jobOnly") and not state.get("jobId"):
        raise HTTPException(404, "Assessment not found")
    require_application(store, task["id"], key, state,
                        message="Apply to this job before starting its assessment")


def public_job(store, job):
    task = store.get_task(job["task_id"])
    info = (task or {}).get("recruiterInfo") or {}
    return {"id": job["id"], "taskId": job["task_id"], "title": job["title"],
            "description": job["description"], "companyName": info.get("companyName") or "Recruiter",
            "stack": (task or {}).get("stack") or [], "status": job["status"], "createdAt": job["created_at"]}


def _rpc(store, name, args):
    try:
        result = store.client.rpc(name, args).execute().data
    except APIError as exc:
        if exc.code == "23505":
            raise HTTPException(409, "An assessment can belong to only one job") from exc
        if exc.code == "P0001":
            raise HTTPException(409, "Job or assessment is no longer available for this action") from exc
        # Avoid revealing database details or accidentally falling back to local storage.
        raise HTTPException(503, "Job storage is unavailable") from exc
    return result[0] if isinstance(result, list) and result else result


def create(store, user, payload):
    task = store.get_task(payload.taskId)
    if not task or task_owner(task) != user.id or payload.taskId == rounds.LEGACY:
        raise HTTPException(404, "Owned assessment not found")
    if not task.get("jobOnly"):
        raise HTTPException(409, "Create a private job assessment draft before posting a job")
    row = dict(id="job-"+uuid4().hex, task_id=payload.taskId, recruiter_id=user.id,
               title=payload.title, description=payload.description, status="open", created_at=_utc_now())
    if store.backend_name == "supabase":
        return _rpc(store, "bc_create_job", {"job": row, "empty_round": rounds.empty_round(store)})
    try:
        with store._connect() as conn:
            conn.execute("begin immediate")
            # Reserving/bumping the same CAS version prevents publication or locking
            # based on a snapshot from before the job was attached.
            versioned = conn.execute("select version,payload from recruitment_rounds where id=?", (payload.taskId,)).fetchone()
            state = json.loads(versioned["payload"]) if versioned else rounds.empty_round(store)
            if state["scoresLocked"] or state["entries"] or state.get("jobId") or state.get("hasAssessmentAttempt") or has_task_submission(store, payload.taskId, conn):
                raise HTTPException(409, "Use a fresh assessment with no prior attempts or published candidates")
            state["jobId"] = row["id"]
            conn.execute("insert into jobs(id,task_id,recruiter_id,title,description,status,created_at) values (:id,:task_id,:recruiter_id,:title,:description,:status,:created_at)", row)
            if versioned:
                conn.execute("update recruitment_rounds set version=version+1,payload=? where id=?", (json.dumps(state), payload.taskId))
            else:
                conn.execute("insert into recruitment_rounds values (?,1,?)", (payload.taskId, json.dumps(state)))
        return row
    except sqlite3.IntegrityError as exc:
        raise HTTPException(409, "An assessment can belong to only one job") from exc


def close(store, job):
    if store.backend_name == "supabase":
        try:
            store.client.table("jobs").update({"status": "closed"}).eq("id", job["id"]).eq("recruiter_id", job["recruiter_id"]).execute()
        except APIError as exc:
            raise HTTPException(503, "Job storage is unavailable") from exc
    else:
        with store._connect() as conn:
            conn.execute("update jobs set status='closed' where id=? and recruiter_id=?", (job["id"], job["recruiter_id"]))
    return by_id(store, job["id"])


def apply(store, job, key):
    row = {"job_id": job["id"], "candidate_key": key, "created_at": _utc_now()}
    if store.backend_name == "supabase":
        return _rpc(store, "bc_apply_job", {"application": row})
    with store._connect() as conn:
        # Serializes close vs apply and duplicate applications.
        conn.execute("begin immediate")
        existing = conn.execute("select * from applications where job_id=? and candidate_key=?", (job["id"], key)).fetchone()
        if existing:
            return dict(existing)
        current = conn.execute("select status from jobs where id=?", (job["id"],)).fetchone()
        if not current or current["status"] != "open":
            raise HTTPException(409, "Applications are closed")
        conn.execute("insert into applications(job_id,candidate_key,created_at) values (:job_id,:candidate_key,:created_at)", row)
    return row


def linked_job(store, task_id, state):
    # The round marker is atomically installed with the job. Check it even when
    # job UI is disabled, without querying new tables for unrelated assessments.
    if not state.get("jobId"):
        return None
    job = by_id(store, state["jobId"])
    if job["task_id"] != task_id:
        raise HTTPException(409, "Job assessment association is invalid")
    return job


def require_application(store, task_id, key, state, message="Apply to this job before publishing its assessment"):
    job = linked_job(store, task_id, state)
    if job and not _table_rows(store, "applications", job_id=job["id"], candidate_key=key):
        raise HTTPException(409, message)


def require_closed_for_lock(store, task_id, state):
    job = linked_job(store, task_id, state)
    if job and job["status"] == "open":
        raise HTTPException(409, "Close job applications before locking assessment scores")


def application_projection(job, application, state, secret, staff=False):
    key = application["candidate_key"]
    evidence = state["entries"].get(key)
    invites = [i for i in state.get("invitations", {}).values()
               if i["candidateKey"] == key and i["recruiterId"] == job["recruiter_id"]]
    invite = max(invites, key=lambda i: i["createdAt"], default=None)
    stage = "applied"
    if evidence:
        stage = "assessed"
        if state["scoresLocked"]:
            stage = "shortlisted" if evidence.get("shortlisted") else "not_shortlisted"
    elif state["scoresLocked"]:
        stage = "assessment_closed"
    if invite:
        status = rounds.invitation_status(invite)
        stage = "invited" if status == "pending" else status
    return {**({"candidateAlias": rounds.alias(secret, job["task_id"], key)} if staff else {}),
            "stage": stage, "appliedAt": application["created_at"],
            "scoresLocked": state["scoresLocked"],
            "evidenceStatus": evidence.get("evidenceStatus") if evidence else None}


def has_candidate_application(store, key):
    return bool(_table_rows(store, "applications", candidate_key=key))


def register_jobs(app, cfg, store, candidate_id):
    def enabled():
        if not cfg.jobs_enabled:
            raise HTTPException(404, "Job pipeline is not enabled")

    def existing_access(owner=None, job_id=None):
        if not cfg.jobs_enabled and not has_linked_jobs(store, owner, job_id):
            raise HTTPException(404, "Job not found")

    @app.get("/api/v1/jobs")
    def discover(user: AuthUser = Depends(require_roles("candidate"))):
        existing_access()
        if not cfg.jobs_enabled:
            return []
        return [public_job(store, j) for j in _table_rows(store, "jobs", status="open")]

    @app.get("/api/v1/candidate/applications")
    def mine(user: AuthUser = Depends(require_roles("candidate"))):
        existing_access()
        result = []
        for application in _table_rows(store, "applications", candidate_key=candidate_id(user)):
            job = by_id(store, application["job_id"])
            state = rounds.read_round(store, job["task_id"])[1]
            result.append({"job": public_job(store, job), **application_projection(job, application, state, cfg.proof_signing_secret)})
        return result

    @app.post("/api/v1/jobs/{job_id}/apply")
    def submit(job_id: str, user: AuthUser = Depends(require_roles("candidate"))):
        existing_access(job_id=job_id)
        job = by_id(store, job_id)
        key = candidate_id(user)
        if cfg.jobs_enabled:
            application = apply(store, job, key)
        else:
            # A retry is a read, not a new admission. Preserve idempotence.
            admitted = _table_rows(store, "applications", job_id=job_id, candidate_key=key)
            if not admitted:
                raise HTTPException(404, "Job applications are paused")
            application = admitted[0]
        state = rounds.read_round(store, job["task_id"])[1]
        return {"job": public_job(store, job), **application_projection(job, application, state, cfg.proof_signing_secret)}

    @app.get("/api/v1/recruiter/jobs")
    def recruiter_jobs(user: AuthUser = Depends(require_roles("recruiter"))):
        existing_access(owner=user.id)
        jobs = _table_rows(store, "jobs", recruiter_id=user.id)
        used = {job["task_id"] for job in jobs}
        tasks = []
        for task in store.list_tasks() if cfg.jobs_enabled else []:
            if task.get("jobOnly") and task_owner(task) == user.id and task["id"] not in used and task["id"] != rounds.LEGACY:
                state = rounds.read_round(store, task["id"])[1]
                if not state["scoresLocked"] and not state["entries"] and not state.get("jobId") and not state.get("hasAssessmentAttempt") and not has_task_submission(store, task["id"]):
                    tasks.append({"id": task["id"], "title": task["title"]})
        return {"jobs": [public_job(store, j) for j in jobs], "eligibleTasks": tasks, "admissionsEnabled": cfg.jobs_enabled}

    @app.post("/api/v1/recruiter/jobs", status_code=201)
    def post(payload: JobCreate, user: AuthUser = Depends(require_roles("recruiter"))):
        enabled()
        return public_job(store, create(store, user, payload))

    @app.post("/api/v1/recruiter/jobs/{job_id}/close")
    def stop(job_id: str, user: AuthUser = Depends(require_roles("recruiter"))):
        existing_access(owner=user.id, job_id=job_id)
        return public_job(store, close(store, owned_job(store, job_id, user)))

    @app.get("/api/v1/recruiter/jobs/{job_id}/pipeline")
    def pipeline(job_id: str, user: AuthUser = Depends(require_roles("recruiter"))):
        existing_access(owner=user.id, job_id=job_id)
        job = owned_job(store, job_id, user)
        state = rounds.read_round(store, job["task_id"])[1]
        return {"job": public_job(store, job), "scoresLocked": state["scoresLocked"],
                "applications": [application_projection(job, a, state, cfg.proof_signing_secret, staff=True)
                                 for a in _table_rows(store, "applications", job_id=job_id)]}
