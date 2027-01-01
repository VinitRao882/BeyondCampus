"""Private job pipeline: API authorization, proof/consent integration and CAS races."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from threading import Barrier, Event

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app import auth, jobs, rounds
from app.auth import AuthUser
from app.config import Settings
from app.main import create_app
from app.seed import TASK_BRIEF
from app.remote_runner import EvaluatorUnavailable
from app.store import LocalSqliteStore

TASK = "owned-job-task"
Q = "?roundId=" + TASK
PAYLOAD = {"taskId": TASK, "title": "Python intern", "description": "Build and test a small Python service."}


def h(who):
    return {"Authorization": "Bearer " + who}


def base(who):
    return "BC-" + sha256(who.encode()).hexdigest()[:24].upper()


@pytest.fixture
def setup(tmp_path, monkeypatch):
    settings = Settings(_env_file=None, jobs_enabled=True, auth_required=True,
                        supabase_url="https://synthetic.invalid", supabase_anon_key="synthetic",
                        judge0_base_url="https://synthetic.invalid", sqlite_path=str(tmp_path/"jobs.db"))
    roles = {"r1":"recruiter", "r2":"recruiter", "reviewer":"reviewer",
             "alice":"candidate", "bob":"candidate", "charlie":"candidate"}
    monkeypatch.setattr(auth, "_verify_supabase_jwt", lambda token, _: AuthUser(token, token+"@example.test", roles[token], token+" Public"))
    monkeypatch.setattr("app.remote_runner.execute_remote", lambda *a, **kw: (3, "6"))
    store = LocalSqliteStore(settings.sqlite_path)
    for tid, owner in [(TASK,"r1"), ("other-job-task","r2"), ("fresh-r1-task","r1"), ("standalone-task","r1")]:
        store.create_task(dict(TASK_BRIEF, id=tid, jobOnly=tid!="standalone-task", hiddenCases=[{"stdin":"3","expectedOutput":"6"}],
                               recruiterInfo={"companyName":"Synthetic", "recruiterUserId":owner}))
    return TestClient(create_app(settings,store)), store, settings


def post(client, payload=PAYLOAD, who="r1"):
    return client.post("/api/v1/recruiter/jobs", headers=h(who), json=payload)


def apply(client, jid, who="alice"):
    return client.post("/api/v1/jobs/"+jid+"/apply", headers=h(who))


def pipeline(client, jid, who="r1"):
    return client.get("/api/v1/recruiter/jobs/"+jid+"/pipeline", headers=h(who))


def close(client, jid, who="r1"):
    return client.post("/api/v1/recruiter/jobs/"+jid+"/close", headers=h(who))


def mine(client, who="alice"):
    return client.get("/api/v1/candidate/applications", headers=h(who)).json()


def test_job_ownership_validation_and_discovery(setup):
    client, store, _ = setup
    assert post(client, who="alice").status_code == 403
    assert post(client, who="reviewer").status_code == 403
    assert post(client, who="r2").status_code == 404
    assert post(client, dict(PAYLOAD, taskId="task-fastapi-001")).status_code == 404
    assert post(client, dict(PAYLOAD, taskId="legacy")).status_code == 404
    assert post(client, dict(PAYLOAD,title="   ")).status_code == 422
    eligible = client.get("/api/v1/recruiter/jobs", headers=h("r1")).json()["eligibleTasks"]
    assert {t["id"] for t in eligible} == {TASK,"fresh-r1-task"}
    created = post(client)
    assert created.status_code == 201, created.text
    job = created.json()
    assert "recruiter_id" not in job and "recruiterUserId" not in job
    assert post(client).status_code == 409
    assert pipeline(client,job["id"],"r2").status_code == 404
    assert close(client,job["id"],"r2").status_code == 404
    assert apply(client,job["id"],"r1").status_code == 403
    assert client.get("/api/v1/jobs").status_code == 401
    public = client.get("/api/v1/jobs", headers=h("alice"))
    assert public.headers["cache-control"] == "no-store"
    assert public.json() == [job]
    assert client.get("/api/v1/recruiter/jobs", headers=h("r2")).json()["jobs"] == []
    assert store.get_task(TASK)["recruiterInfo"]["recruiterUserId"] == "r1"


def test_full_job_application_assessment_and_consent(setup):
    client, store, settings = setup
    jid = post(client).json()["id"]
    first = apply(client,jid)
    assert first.status_code == 200
    assert first.json()["stage"] == "applied"
    assert "candidateAlias" not in first.json()
    assert apply(client,jid).json() == first.json()
    assert client.post("/api/v1/admin/users/role", headers=h("reviewer"), json={"userId":"alice","role":"recruiter"}).status_code == 403
    assert mine(client,"bob") == []
    assert apply(client,jid,"charlie").status_code == 200
    cohort = pipeline(client,jid).json()["applications"]
    assert len(cohort) == 2
    alias = rounds.alias(settings.proof_signing_secret,TASK,base("alice"))
    assert alias in str(cohort) and base("alice") not in str(cohort)
    assert "candidate_key" not in str(cohort) and "alice" not in str(cohort)

    def assessment(who):
        sub = client.post("/api/v1/submissions/run", headers=h(who), json={"taskId":TASK,"code":"print(int(input())*2)"})
        assert sub.status_code == 200, sub.text
        sid = sub.json()["submissionId"]
        viva = client.post("/api/v1/viva/submit", headers=h(who), json={"submissionId":sid,"answers":{
            "vq-1":"I handle HTTPException 404 for missing input with error checking.",
            "vq-2":"I handle an empty input and zero explicitly to avoid invalid results."}})
        assert viva.status_code == 200, viva.text
        return sid, viva.json()["token"]

    assert client.post("/api/v1/submissions/run", headers=h("bob"), json={"taskId":TASK,"code":"print(6)"}).status_code == 409
    # Simulate an old-version standalone proof created after job attachment;
    # publication still independently enforces applicant membership.
    original_reserve = jobs.authorize_attempt
    try:
        jobs.authorize_attempt = lambda *a: None
        bob_sid, _ = assessment("bob")
    finally:
        jobs.authorize_attempt = original_reserve
    assert client.post("/api/v1/candidates/publish-live"+Q, headers=h("bob"), json={"submissionId":bob_sid}).status_code == 409
    assert client.post("/api/v1/candidates/publish-live", headers=h("bob"), json={"submissionId":bob_sid}).status_code == 409
    sid, token = assessment("alice")
    pub = client.post("/api/v1/candidates/publish-live"+Q, headers=h("alice"), json={"submissionId":sid})
    assert pub.status_code == 200, pub.text
    assert mine(client)[0]["stage"] == "assessed"
    assert client.post("/api/v1/recruiter/lock-scores"+Q, headers=h("r1")).status_code == 409
    assert close(client,jid).status_code == 200
    assert close(client,jid).json()["status"] == "closed"
    assert client.get("/api/v1/jobs", headers=h("bob")).json() == []
    assert apply(client,jid,"bob").status_code == 409
    assert apply(client,jid).status_code == 200
    # Existing applicant can still submit after applications close, until scores lock.
    assert client.post("/api/v1/candidates/publish-live"+Q, headers=h("alice"), json={"submissionId":sid}).status_code == 200
    assert client.patch("/api/v1/recruiter/cutoff"+Q, headers=h("r1"), json={"cutoff":40}).status_code == 200
    assert client.post("/api/v1/recruiter/lock-scores"+Q, headers=h("r1")).status_code == 200
    assert mine(client)[0]["stage"] == "shortlisted"
    assert mine(client,"charlie")[0]["stage"] == "assessment_closed"
    assert client.post("/api/v1/candidates/publish-live"+Q, headers=h("alice"), json={"submissionId":sid}).status_code == 409
    sent = client.post("/api/v1/recruiter/invitations"+Q, headers=h("r1"), json={"candidateId":alias})
    assert sent.status_code == 200, sent.text
    assert mine(client)[0]["stage"] == "invited"
    assert sent.json()["candidates"][0]["identity"] is None
    inv = client.get("/api/v1/candidate/invitations", headers=h("alice")).json()[0]
    assert client.post("/api/v1/candidate/invitations/"+inv["id"]+"/respond"+Q, headers=h("alice"), json={"decision":"accepted"}).status_code == 200
    assert mine(client)[0]["stage"] == "accepted"
    accepted = client.get("/api/v1/state"+Q, headers=h("r1")).json()["candidates"][0]
    assert accepted["identity"]["realName"] == "alice Public"
    data = pipeline(client,jid).json()
    assert "identity" not in str(data) and sid not in str(data) and token not in str(data)
    assert next(a for a in data["applications"] if a["candidateAlias"]==alias)["stage"] == "accepted"
    assert client.post("/api/v1/proof/verify",json={"token":token}).json()["valid"]
    assert store.get_submission(sid)["proofToken"] == token


def test_reject_existing_round_and_unrelated_round_unchanged(setup):
    client, store, cfg = setup
    tid = "standalone-task"
    row = dict(id=base("alice"),label="Candidate",taskId=tid,identity={"realName":"Private"},
               rubricScore=80,evidenceStatus="verified",reviewerDecision={})
    rounds.publish(store,tid,row,cfg.proof_signing_secret)
    before = rounds.read_round(store,tid)
    assert post(client, dict(PAYLOAD,taskId=tid)).status_code == 409
    assert rounds.read_round(store,tid) == before
    assert client.post("/api/v1/recruiter/lock-scores?roundId="+tid, headers=h("r1")).status_code == 200


def test_concurrent_duplicate_and_close_are_serialized(setup):
    client, store, _ = setup
    jid = post(client).json()["id"]
    with ThreadPoolExecutor(max_workers=5) as pool:
        results = list(pool.map(lambda _: apply(client,jid), range(5)))
    assert all(r.status_code == 200 for r in results)
    assert len({r.json()["appliedAt"] for r in results}) == 1
    gate = Barrier(2)
    def go_apply():
        gate.wait()
        return apply(client,jid,"bob").status_code
    def go_close():
        gate.wait()
        return close(client,jid).status_code
    with ThreadPoolExecutor(max_workers=2) as pool:
        a, b = pool.submit(go_apply), pool.submit(go_close)
        admission, closure = a.result(), b.result()
    assert closure == 200 and admission in (200,409)
    assert len(mine(client,"bob")) == (admission == 200)
    assert apply(client,jid,"charlie").status_code == 409
    assert len(jobs._table_rows(store,"applications",job_id=jid)) == 1+(admission==200)


def test_job_attachment_invalidates_old_round_snapshot(setup,monkeypatch):
    client, store, cfg = setup
    # Pause the CAS publication after the original validation, attach a job,
    # then allow publication to retry; it must observe the new job and fail.
    initial_validate = jobs.require_application
    finished = False
    def overlapping_validate(state):
        nonlocal finished
        initial_validate(store,TASK,base("alice"),state)
        if not finished:
            finished = True
            assert post(client).status_code == 201
    row = dict(id=base("alice"),label="Candidate",taskId=TASK,identity={"realName":"Private"},
               rubricScore=80,evidenceStatus="verified",reviewerDecision={})
    with pytest.raises(HTTPException) as e:
        rounds.publish(store,TASK,row,cfg.proof_signing_secret,validate=overlapping_validate)
    assert e.value.status_code == 409
    state = rounds.read_round(store,TASK)[1]
    assert state["entries"] == {} and state["jobId"]


def test_feature_disabled_does_not_query_jobs(setup,monkeypatch):
    client, store, cfg = setup
    cfg.jobs_enabled=False
    monkeypatch.setattr(jobs,"_table_rows",lambda *a,**kw: pytest.fail("disabled jobs accessed storage"))
    assert client.get("/api/v1/jobs",headers=h("alice")).status_code == 404
    assert client.get("/api/v1/recruiter/jobs",headers=h("r1")).status_code == 404
    assert client.get("/api/v1/state?roundId=standalone-task",headers=h("r1")).status_code == 200
    assert client.get("/api/v1/state"+Q,headers=h("r1")).status_code == 404


def test_disabling_ui_does_not_bypass_linked_round_guards(setup):
    client, store, cfg = setup
    jid = post(client).json()["id"]
    assert apply(client,jid).status_code == 200
    cfg.jobs_enabled = False
    row = dict(id=base("bob"),label="Candidate",taskId=TASK,identity={"realName":"Private"},
               rubricScore=80,evidenceStatus="verified",reviewerDecision={})
    with pytest.raises(HTTPException) as e:
        rounds.publish(store,TASK,row,cfg.proof_signing_secret,
                       validate=lambda state: jobs.require_application(store,TASK,base("bob"),state))
    assert e.value.status_code == 409
    assert client.post("/api/v1/recruiter/lock-scores"+Q,headers=h("r1")).status_code == 409
    assert client.get("/api/v1/jobs",headers=h("alice")).json() == []
    assert len(mine(client)) == 1 and mine(client,"bob") == []
    assert apply(client,jid,"bob").status_code == 404
    assert apply(client,jid).status_code == 200
    assert post(client,dict(PAYLOAD,taskId="fresh-r1-task")).status_code == 404
    listed = client.get("/api/v1/recruiter/jobs",headers=h("r1")).json()
    assert listed["admissionsEnabled"] is False and not listed["eligibleTasks"]
    assert listed["jobs"][0]["id"] == jid
    assert client.get("/api/v1/recruiter/jobs",headers=h("r2")).status_code == 404
    assert pipeline(client,jid,"r2").status_code == 404
    assert close(client,jid,"r2").status_code == 404
    assert pipeline(client,jid).status_code == 200
    assert client.post("/api/v1/admin/users/role",headers=h("reviewer"),json={"userId":"alice","role":"recruiter"}).status_code == 403
    assert jobs.by_id(store,jid)["status"] == "open"
    run = client.post("/api/v1/submissions/run",headers=h("alice"),json={"taskId":TASK,"code":"print(6)"})
    assert run.status_code == 200
    sid = run.json()["submissionId"]
    viva = client.post("/api/v1/viva/submit",headers=h("alice"),json={"submissionId":sid,"answers":{}})
    assert viva.status_code == 200
    assert client.post("/api/v1/candidates/publish-live"+Q,headers=h("alice"),json={"submissionId":sid}).status_code == 200
    assert close(client,jid).status_code == 200
    assert close(client,jid).json()["status"] == "closed"
    assert client.post("/api/v1/recruiter/lock-scores"+Q,headers=h("r1")).status_code == 200
    assert mine(client)[0]["scoresLocked"] is True


def test_prior_persisted_unpublished_attempt_blocks_job_without_changing_proof(setup):
    client, store, cfg = setup
    tid = "standalone-task"
    r = client.post("/api/v1/submissions/run",headers=h("alice"),json={"taskId":tid,"code":"print(6)"})
    assert r.status_code == 200
    sid = r.json()["submissionId"]
    viva = client.post("/api/v1/viva/submit",headers=h("alice"),json={"submissionId":sid,"answers":{}})
    assert viva.status_code == 200
    token = viva.json()["token"]
    before = rounds.read_round(store,tid)
    assert not before[1].get("hasAssessmentAttempt")
    assert post(client,dict(PAYLOAD,taskId=tid)).status_code == 409
    assert rounds.read_round(store,tid) == before
    assert tid not in {t["id"] for t in client.get("/api/v1/recruiter/jobs",headers=h("r1")).json()["eligibleTasks"]}
    assert client.post("/api/v1/candidates/publish-live?roundId="+tid,headers=h("alice"),json={"submissionId":sid}).status_code == 200
    assert store.get_submission(sid)["proofToken"] == token
    assert client.post("/api/v1/proof/verify",json={"token":token}).json()["valid"]


def test_standalone_task_cannot_attach_while_evaluation_in_flight(setup,monkeypatch):
    # A public/standalone assessment is never eligible, including during evaluation.
    client, store, cfg = setup
    entered, resume = Event(), Event()
    original = __import__("app.main",fromlist=["grade_stdout"]).grade_stdout
    def pause(*args,**kwargs):
        entered.set()
        assert resume.wait(5)
        return original(*args,**kwargs)
    monkeypatch.setattr("app.main.grade_stdout",pause)
    with ThreadPoolExecutor(max_workers=1) as pool:
        future = pool.submit(client.post,"/api/v1/submissions/run",headers=h("alice"),
                             json={"taskId":"standalone-task","code":"print(6)"})
        try:
            assert entered.wait(5)
            assert not jobs.has_task_submission(store,"standalone-task")
            assert post(client,dict(PAYLOAD,taskId="standalone-task")).status_code == 409
        finally:
            resume.set()
        assert future.result(timeout=5).status_code == 200


def test_job_attachment_wins_attempt_race_and_blocks_nonapplicant_before_evaluation(setup,monkeypatch):
    client, store, cfg = setup
    original = rounds.read_round
    injected = False
    def overlapping(store_arg, task_id):
        nonlocal injected
        if task_id == TASK and not injected:
            injected = True
            assert post(client).status_code == 201
        return original(store_arg,task_id)
    monkeypatch.setattr(rounds,"read_round",overlapping)
    monkeypatch.setattr("app.main.grade_stdout",lambda *a: pytest.fail("nonapplicant evaluated"))
    result = client.post("/api/v1/submissions/run",headers=h("alice"),json={"taskId":TASK,"code":"print(6)"})
    assert result.status_code == 409
    assert rounds.read_round(store,TASK)[1]["jobId"]
    assert not jobs.has_task_submission(store,TASK)


@pytest.mark.parametrize("kind", ["outage","oversize","twist","paused"])
def test_private_draft_cannot_be_poisoned(setup,monkeypatch,kind):
    client,store,cfg=setup
    monkeypatch.setattr("app.main.grade_stdout",lambda *a: pytest.fail("draft evaluator called"))
    monkeypatch.setattr("app.main.evaluate_twist",lambda *a,**k: pytest.fail("draft twist called"))
    if kind=="paused":
        cfg.jobs_enabled=False
    url="/api/v1/submissions/"+("twist" if kind=="twist" else "run")
    result=client.post(url,headers=h("alice"),json={"taskId":TASK,"code":"x"*16001 if kind=="oversize" else "print(6)"})
    assert result.status_code == (422 if kind=="oversize" else 404)
    assert rounds.read_round(store,TASK)[0] is None
    assert not jobs.has_task_submission(store,TASK)
    cfg.jobs_enabled=True
    assert post(client).status_code == 201


def test_job_draft_create_access_and_publish(setup):
    client,store,cfg=setup
    payload={"id":"new-private-task","title":"Private task","role":"Python intern","summary":"Read and double input.","starterCode":"print(6)","hiddenCases":[{"stdin":"3","expectedOutput":"6"}],"jobOnly":True}
    assert client.post("/api/v1/tasks",headers=h("reviewer"),json=payload).status_code==403
    cfg.jobs_enabled=False
    assert client.post("/api/v1/tasks",headers=h("r1"),json=payload).status_code==403
    cfg.jobs_enabled=True
    r=client.post("/api/v1/tasks",headers=h("r1"),json=payload)
    assert r.status_code==201 and r.json()["jobOnly"] is True
    tid=payload["id"]
    path="/api/v1/tasks/"+tid
    assert tid not in {t["id"] for t in client.get("/api/v1/tasks").json()}
    assert client.get(path,headers=h("alice")).status_code==404
    assert client.get(path+"/twist",headers=h("alice")).status_code==404
    assert client.get("/api/v1/state?roundId="+tid,headers=h("r1")).status_code==404
    assert client.post("/api/v1/recruiter/lock-scores?roundId="+tid,headers=h("r1")).status_code==404
    jid=post(client,dict(PAYLOAD,taskId=tid)).json()["id"]
    assert client.get(path).status_code==401
    assert client.get(path,headers=h("alice")).status_code==409
    assert client.get(path+"/twist",headers=h("alice")).status_code==409
    assert apply(client,jid).status_code==200
    assert tid not in {t["id"] for t in client.get("/api/v1/tasks").json()}
    r=client.get(path,headers=h("alice"))
    assert r.status_code==200 and "hiddenCases" not in r.json() and r.headers["cache-control"]=="no-store"
    assert client.get(path,headers=h("bob")).status_code==409
    cfg.jobs_enabled=False
    assert client.get(path,headers=h("alice")).status_code==200
    assert client.get(path+"/twist",headers=h("alice")).status_code==200
    assert client.get(path,headers=h("bob")).status_code==409


def test_public_assessment_outage_has_no_reservation_side_effect(setup,monkeypatch):
    client,store,cfg=setup
    def fail(*a,**k): raise EvaluatorUnavailable("offline")
    monkeypatch.setattr("app.main.grade_stdout",fail)
    r=client.post("/api/v1/submissions/run",headers=h("alice"),json={"taskId":"standalone-task","code":"print(6)"})
    assert r.status_code==503
    assert rounds.read_round(store,"standalone-task")[0] is None
    assert not jobs.has_task_submission(store,"standalone-task")


def test_paused_lookup_does_not_scan_catalog_or_rounds(setup,monkeypatch):
    client,store,cfg=setup
    jid=post(client).json()["id"]
    assert apply(client,jid).status_code==200
    cfg.jobs_enabled=False
    monkeypatch.setattr(store,"list_tasks",lambda: pytest.fail("catalog scan"))
    assert client.get("/api/v1/jobs",headers=h("alice")).json()==[]
    assert client.get("/api/v1/recruiter/jobs",headers=h("r1")).status_code==200
    assert client.get("/api/v1/recruiter/jobs",headers=h("r2")).status_code==404
    assert close(client,jid).status_code==200
    assert len(mine(client))==1


def test_sql_migration_and_schema_have_matching_attempt_guard_and_private_grants():
    from pathlib import Path
    root = Path(__file__).resolve().parents[1] / "supabase"
    migration = (root/"migrations/20270101170000_job_applications.sql").read_text()
    schema = (root/"schema.sql").read_text()
    assert migration.strip() in schema
    assert "for update" in migration
    assert "hasAssessmentAttempt" in migration
    assert "exists (select 1 from public.submissions" in migration
    assert "revoke all on public.jobs, public.applications from public, anon, authenticated" in migration
    assert "revoke execute on function public.bc_create_job(jsonb,jsonb) from public, anon, authenticated" in migration
    assert "revoke execute on function public.bc_apply_job(jsonb) from public, anon, authenticated" in migration
    assert "security invoker set search_path = ''" in migration

def test_job_only_migration_uses_private_invoker_rpc():
    from pathlib import Path
    root=Path(__file__).resolve().parents[1]/"supabase"
    migration=(root/"migrations/20270101173000_job_bound_task_publication.sql").read_text()
    assert migration.strip() in (root/"schema.sql").read_text()
    assert "and t.job_only" in migration
    assert "security invoker set search_path = ''" in migration
    assert "for update" in migration
    assert "revoke execute on function public.bc_create_job(jsonb,jsonb) from public, anon, authenticated" in migration

def test_job_draft_existing_submission_is_still_rejected(setup,monkeypatch):
    client,store,cfg=setup
    # Historical/corrupt data must not become a job just because it has the draft flag.
    monkeypatch.setattr(jobs,"authorize_attempt",lambda *a: None)
    r=client.post("/api/v1/submissions/run",headers=h("alice"),json={"taskId":TASK,"code":"print(6)"})
    assert r.status_code==200
    sid=r.json()["submissionId"]
    assert post(client).status_code==409
    assert store.get_submission(sid)["submissionId"]==sid


def test_missing_optional_table_only_is_tolerated_while_paused():
    from postgrest.exceptions import APIError
    from types import SimpleNamespace
    class Query:
        def __init__(self, code, markers=False): self.code=code; self.markers=markers
        def table(self,name): self.name=name; return self
        def select(self,name): assert name=="id"; return self
        def eq(self,*args): return self
        def filter(self,*args): assert args==("payload->>jobId","not.is","null"); return self
        def limit(self,value): assert value==1; return self
        def execute(self):
            if self.name=="recruitment_rounds":
                return SimpleNamespace(data=[{"id":"existing"}] if self.markers else [])
            raise APIError({"code":self.code,"message":"synthetic"})
    for code in ["42P01","PGRST205"]:
        assert jobs.has_linked_jobs(SimpleNamespace(backend_name="supabase",client=Query(code))) is False
        with pytest.raises(HTTPException) as e:
            jobs.has_linked_jobs(SimpleNamespace(backend_name="supabase",client=Query(code,True)))
        assert e.value.status_code==503
    with pytest.raises(HTTPException) as e:
        jobs.has_linked_jobs(SimpleNamespace(backend_name="supabase",client=Query("42501")))
    assert e.value.status_code==503


def test_local_upgrade_keeps_existing_job_and_marks_task_private(setup):
    client,store,cfg=setup
    jid=post(client).json()["id"]
    assert apply(client,jid).status_code==200
    with store._connect() as conn:
        conn.execute("update tasks set payload=json_remove(payload,'$.jobOnly') where id=?", (TASK,))
    upgraded=LocalSqliteStore(cfg.sqlite_path)
    assert upgraded.get_task(TASK)["jobOnly"] is True
    assert jobs.by_id(upgraded,jid)["id"]==jid
    assert jobs.has_candidate_application(upgraded,base("alice"))
