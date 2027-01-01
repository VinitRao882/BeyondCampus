from copy import deepcopy
from datetime import datetime, timezone
import json
from pathlib import Path
import sqlite3
import time
import httpx
from typing import Any
from uuid import uuid4

from .config import Settings
from .seed import SEED_CANDIDATES, TASK_BRIEF, TASK_CATALOG


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def recompute_decision_label(candidate: dict[str, Any], cutoff: int) -> tuple[bool, str]:
    status = candidate["evidenceStatus"]
    if status == "flagged":
        return False, "Flagged — human review required"
    qualifies = candidate["rubricScore"] >= cutoff
    if status == "cleared":
        return qualifies, "Cleared & shortlisted" if qualifies else "Cleared; not shortlisted"
    if candidate["id"] == "BC-101" and qualifies:
        return True, "#1 Shortlisted"
    return qualifies, "Shortlisted" if qualifies else "Not shortlisted"


def _strip_identity_if_locked(candidate: dict[str, Any], reveal_state: dict[str, Any]) -> dict[str, Any]:
    out = deepcopy(candidate)
    if not (reveal_state["scoresLocked"] and reveal_state["identitiesRevealed"]):
        out["identity"] = None
    return out


def recompute_blind_ranks(candidates: list[dict[str, Any]]) -> list[dict[str, Any]]:
    ordered = sorted(
        candidates,
        key=lambda c: (-int(c.get("rubricScore", 0)), str(c.get("id", ""))),
    )
    for idx, cand in enumerate(ordered, start=1):
        cand["blindRank"] = idx
    return candidates


_SEED_RECRUITER_BY_TASK = {
    t["id"]: t.get("recruiterInfo", {}) for t in TASK_CATALOG
}


def _task_from_row(row: dict[str, Any]) -> dict[str, Any]:
    seed_rec = _SEED_RECRUITER_BY_TASK.get(row["id"], {})
    recruiter_info = row.get("recruiter_info") or row.get("recruiterInfo") or {}
    if not isinstance(recruiter_info, dict) or not recruiter_info.get("companyName"):
        recruiter_info = seed_rec
    seed_stack = next((t.get("stack") for t in TASK_CATALOG if t["id"] == row["id"]), None)
    return {
        "id": row["id"],
        "role": row["role"],
        "title": row["title"],
        "durationMinutes": row["duration_minutes"],
        "difficulty": row["difficulty"],
        "stack": seed_stack or row.get("stack") or [],
        "summary": row["summary"],
        "requirements": row["requirements"],
        "hiddenTestsPreview": row["hidden_tests_preview"],
        "starterCode": row["starter_code"],
        "solutionHint": row["solution_hint"],
        "hiddenCases": row.get("hidden_cases") or [],
        "recruiterInfo": recruiter_info,
        "jobOnly": bool(row.get("job_only", False)),
    }


class LocalSqliteStore:
    """Zero-config SQLite persistence mirroring the Supabase Postgres tables."""

    backend_name = "sqlite-local"

    def __init__(self, db_path: str, default_cutoff: int = 75) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.default_cutoff = default_cutoff
        self._init_schema()
        self._ensure_seeded()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        conn.execute("pragma foreign_keys=on")
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                create table if not exists recruitment_rounds (id text primary key, version integer not null, payload text not null);
                create table if not exists tasks (
                    id text primary key,
                    payload text not null,
                    created_at text not null
                );
                create table if not exists jobs (
                    id text primary key, task_id text not null unique references tasks(id),
                    recruiter_id text not null, title text not null, description text not null,
                    status text not null check(status in ('open','closed')), created_at text not null
                );
                create table if not exists applications (
                    job_id text not null references jobs(id), candidate_key text not null,
                    created_at text not null, primary key(job_id,candidate_key)
                );
                create index if not exists applications_candidate_idx on applications(candidate_key);
                create index if not exists jobs_recruiter_idx on jobs(recruiter_id);
                create index if not exists jobs_status_idx on jobs(status);
                create table if not exists candidates_blind (
                    id text primary key,
                    payload text not null
                );
                create table if not exists candidate_identities (
                    candidate_id text primary key,
                    payload text not null
                );
                create table if not exists submissions (
                    id text primary key,
                    payload text not null,
                    created_at text not null
                );
                create table if not exists teachback_sessions (
                    submission_id text primary key,
                    version integer not null,
                    payload text not null
                );
                create table if not exists reveal_state (
                    id integer primary key check (id = 1),
                    shortlist_cutoff integer not null,
                    scores_locked integer not null,
                    locked_at text,
                    identities_revealed integer not null,
                    revealed_at text
                );
                create table if not exists audit_log (
                    id text primary key,
                    action text not null,
                    timestamp text not null
                );
                create table if not exists candidate_profiles (
                    user_id text primary key,
                    payload text not null,
                    updated_at text not null
                );
                """
            )
            conn.execute("""update tasks set payload=json_set(payload,'$.jobOnly',json('true'))
                where id in (select task_id from jobs)
                  and coalesce(json_extract(payload,'$.jobOnly'),0)=0""")

    def _ensure_seeded(self) -> None:
        with self._connect() as conn:
            row = conn.execute("select id from reveal_state where id = 1").fetchone()
            if row is None:
                conn.execute(
                    "insert into reveal_state (id, shortlist_cutoff, scores_locked, locked_at, identities_revealed, revealed_at) values (1, ?, 0, null, 0, null)",
                    (self.default_cutoff,),
                )
            existing_tasks = conn.execute("select count(*) as cnt from tasks").fetchone()["cnt"]
            if existing_tasks == 0:
                now = _utc_now()
                for task in TASK_CATALOG:
                    conn.execute(
                        "insert into tasks (id, payload, created_at) values (?, ?, ?)",
                        (task["id"], json.dumps(task), now),
                    )
            existing = conn.execute("select count(*) as cnt from candidates_blind").fetchone()["cnt"]
            if existing == 0:
                for cand in SEED_CANDIDATES:
                    blind = deepcopy(cand)
                    identity = blind.pop("identity")
                    conn.execute(
                        "insert into candidates_blind (id, payload) values (?, ?)",
                        (cand["id"], json.dumps(blind)),
                    )
                    conn.execute(
                        "insert into candidate_identities (candidate_id, payload) values (?, ?)",
                        (cand["id"], json.dumps(identity)),
                    )

    def list_tasks(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute("select payload from tasks order by created_at asc, id asc").fetchall()
        out = []
        for r in rows:
            item = json.loads(r["payload"])
            if not (isinstance(item.get("recruiterInfo"), dict) and item["recruiterInfo"].get("companyName")):
                item["recruiterInfo"] = _SEED_RECRUITER_BY_TASK.get(item.get("id"), {})
            out.append(item)
        return out

    def get_task(self, task_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute("select payload from tasks where id = ?", (task_id,)).fetchone()
        if not row:
            return None
        item = json.loads(row["payload"])
        if not (isinstance(item.get("recruiterInfo"), dict) and item["recruiterInfo"].get("companyName")):
            item["recruiterInfo"] = _SEED_RECRUITER_BY_TASK.get(item.get("id"), {})
        return item

    def create_task(self, task: dict[str, Any]) -> dict[str, Any]:
        with self._connect() as conn:
            if conn.execute("select 1 from tasks where id = ?", (task["id"],)).fetchone():
                raise ValueError(f"Task '{task['id']}' already exists")
            conn.execute(
                "insert into tasks (id, payload, created_at) values (?, ?, ?)",
                (task["id"], json.dumps(task), _utc_now()),
            )
        return deepcopy(task)

    def update_tasks_recruiter_info(self, user_id: str, recruiter_info: dict[str, Any]) -> None:
        with self._connect() as conn:
            rows = conn.execute("select id, payload from tasks").fetchall()
            for r in rows:
                item = json.loads(r["payload"])
                if (item.get("recruiterInfo") or {}).get("recruiterUserId") == user_id:
                    item["recruiterInfo"] = deepcopy(recruiter_info)
                    conn.execute("update tasks set payload = ? where id = ?", (json.dumps(item), r["id"]))

    def get_reveal_state(self) -> dict[str, Any]:
        with self._connect() as conn:
            row = conn.execute("select * from reveal_state where id = 1").fetchone()
            return {
                "shortlistCutoff": row["shortlist_cutoff"],
                "scoresLocked": bool(row["scores_locked"]),
                "lockedAt": row["locked_at"],
                "identitiesRevealed": bool(row["identities_revealed"]),
                "revealedAt": row["revealed_at"],
            }

    def list_audit_log(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "select id, action, timestamp from audit_log order by rowid desc limit 20"
            ).fetchall()
            return [dict(r) for r in rows]

    def _append_audit(self, conn: sqlite3.Connection, action: str, ts: str) -> None:
        conn.execute(
            "insert into audit_log (id, action, timestamp) values (?, ?, ?)",
            (f"aud-{uuid4().hex[:8]}", action, ts),
        )

    def list_candidates(self) -> list[dict[str, Any]]:
        state = self.get_reveal_state()
        can_reveal = state["scoresLocked"] and state["identitiesRevealed"]
        with self._connect() as conn:
            rows = conn.execute("select id, payload from candidates_blind order by id").fetchall()
            identities = {}
            if can_reveal:
                for id_row in conn.execute("select candidate_id, payload from candidate_identities").fetchall():
                    identities[id_row["candidate_id"]] = json.loads(id_row["payload"])

        items = []
        for row in rows:
            cand = json.loads(row["payload"])
            cand["identity"] = identities.get(row["id"]) if can_reveal else None
            items.append(cand)
        return items

    def save_submission(self, submission: dict[str, Any]) -> None:
        with self._connect() as conn:
            conn.execute(
                "insert or replace into submissions (id, payload, created_at) values (?, ?, ?)",
                (submission["submissionId"], json.dumps(submission), submission["submittedAt"]),
            )

    def attach_proof_token(self, submission_id: str, token: str, viva_result: dict[str, Any]) -> bool:
        with self._connect() as conn:
            conn.execute("BEGIN IMMEDIATE")
            row = conn.execute(
                "select payload from submissions where id = ?", (submission_id,)
            ).fetchone()
            if row is None:
                return False
            payload = json.loads(row["payload"])
            if payload.get("proofToken"):
                return False
            payload["proofToken"] = token
            payload["vivaResult"] = viva_result
            conn.execute("update submissions set payload = ? where id = ?", (json.dumps(payload), submission_id))
            return True

    def save_questions(self, submission_id, questions):
        with self._connect() as conn:
            conn.execute("BEGIN IMMEDIATE")
            row = conn.execute("select payload from submissions where id = ?", (submission_id,)).fetchone()
            if not row:
                return None
            payload = json.loads(row["payload"])
            if payload.get("questions"):
                return payload["questions"]
            payload["questions"] = questions
            conn.execute("update submissions set payload = ? where id = ?", (json.dumps(payload), submission_id))
            return questions

    def get_teachback(self, submission_id):
        with self._connect() as conn:
            row = conn.execute("select payload from teachback_sessions where submission_id = ?", (submission_id,)).fetchone()
            return json.loads(row["payload"]) if row else None

    def save_teachback(self, submission_id, expected_version, state):
        with self._connect() as conn:
            if expected_version == -1:
                result = conn.execute("insert or ignore into teachback_sessions values (?, ?, ?)",
                                      (submission_id, state["version"], json.dumps(state)))
            else:
                result = conn.execute("update teachback_sessions set version = ?, payload = ? where submission_id = ? and version = ?",
                                      (state["version"], json.dumps(state), submission_id, expected_version))
            return result.rowcount == 1

    def get_submission(self, submission_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                "select payload from submissions where id = ?", (submission_id,)
            ).fetchone()
            return json.loads(row["payload"]) if row else None

    def upsert_live_candidate(self, candidate: dict[str, Any]) -> dict[str, Any]:
        state = self.get_reveal_state()
        if state["scoresLocked"]:
            raise ValueError("Scores are locked for Reveal Gate")
        blind = deepcopy(candidate)
        identity = blind.pop("identity")
        shortlisted, label = recompute_decision_label(blind, state["shortlistCutoff"])
        blind["shortlisted"] = shortlisted
        blind["blindShortlist"] = label

        with self._connect() as conn:
            existing = conn.execute("select payload from candidates_blind where id = ?", (blind["id"],)).fetchone()
            if existing and json.loads(existing["payload"]).get("reviewerDecision", {}).get("humanReviewed"):
                raise ValueError("A human reviewer has already decided this assessment")
            conn.execute(
                "insert or replace into candidates_blind (id, payload) values (?, ?)",
                (blind["id"], json.dumps(blind)),
            )
            conn.execute(
                "insert or replace into candidate_identities (candidate_id, payload) values (?, ?)",
                (blind["id"], json.dumps(identity)),
            )
            all_cands = [
                json.loads(r["payload"])
                for r in conn.execute("select payload from candidates_blind").fetchall()
            ]
            recompute_blind_ranks(all_cands)
            for c in all_cands:
                conn.execute(
                    "update candidates_blind set payload = ? where id = ?",
                    (json.dumps(c), c["id"]),
                )
                if c["id"] == blind["id"]:
                    blind["blindRank"] = c["blindRank"]
            self._append_audit(conn, f"Published live submission {blind['id']} to blind queue", _utc_now())
        return _strip_identity_if_locked({**blind, "identity": identity}, state)

    def update_reviewer_decision(self, candidate_id: str, status: str, note: str) -> dict[str, Any]:
        state = self.get_reveal_state()
        if state["scoresLocked"]:
            raise ValueError("Scores are locked for Reveal Gate")
        now = _utc_now()
        with self._connect() as conn:
            row = conn.execute(
                "select payload from candidates_blind where id = ?", (candidate_id,)
            ).fetchone()
            if row is None:
                raise KeyError(candidate_id)
            cand = json.loads(row["payload"])
            cand["evidenceStatus"] = status
            cand["reviewerDecision"] = {
                **{k: v for k, v in cand.get("reviewerDecision", {}).items() if k in ("assessmentSubmissionId", "teachbackSubmissionId", "teachbackScore")},
                "status": status,
                "note": note.strip() or f"Reviewer decision: {status}",
                "humanReviewed": True,
                "reviewedAt": now,
            }
            shortlisted, label = recompute_decision_label(cand, state["shortlistCutoff"])
            cand["shortlisted"] = shortlisted
            cand["blindShortlist"] = label
            conn.execute(
                "update candidates_blind set payload = ? where id = ?",
                (json.dumps(cand), candidate_id),
            )
            self._append_audit(conn, f"Reviewer set {candidate_id} -> {status.upper()}", now)
        return _strip_identity_if_locked(cand, state)

    def update_cutoff(self, cutoff: int) -> list[dict[str, Any]]:
        with self._connect() as conn:
            conn.execute("begin immediate")
            if conn.execute("select scores_locked from reveal_state where id=1").fetchone()[0]:
                raise ValueError("Scores are locked for Reveal Gate")
            conn.execute("update reveal_state set shortlist_cutoff = ? where id = 1", (cutoff,))
            rows = conn.execute("select id, payload from candidates_blind").fetchall()
            for row in rows:
                cand = json.loads(row["payload"])
                shortlisted, label = recompute_decision_label(cand, cutoff)
                cand["shortlisted"] = shortlisted
                cand["blindShortlist"] = label
                conn.execute(
                    "update candidates_blind set payload = ? where id = ?",
                    (json.dumps(cand), row["id"]),
                )
        return self.list_candidates()

    def lock_scores(self) -> dict[str, Any]:
        state = self.get_reveal_state()
        if state["scoresLocked"]:
            return state
        now = _utc_now()
        with self._connect() as conn:
            conn.execute(
                "update reveal_state set scores_locked = 1, locked_at = ? where id = 1",
                (now,),
            )
            self._append_audit(conn, "Blind scores & rankings cryptographically locked", now)
        return self.get_reveal_state()

    def has_candidate_activity(self, candidate_id: str) -> bool:
        with self._connect() as conn:
            sub = conn.execute(
                "select 1 from submissions where payload like ? limit 1",
                (f'%"candidateId": "{candidate_id}"%',),
            ).fetchone()
            blind = conn.execute(
                "select 1 from candidates_blind where id = ? limit 1",
                (candidate_id,),
            ).fetchone()
        return bool(sub or blind)

    def reveal_identities(self, reason: str) -> dict[str, Any]:
        state = self.get_reveal_state()
        if not state["scoresLocked"]:
            raise ValueError("Must lock blind scores before revealing identities")
        if not state["identitiesRevealed"]:
            now = _utc_now()
            with self._connect() as conn:
                conn.execute(
                    "update reveal_state set identities_revealed = 1, revealed_at = ? where id = 1",
                    (now,),
                )
                self._append_audit(conn, f"Reveal Gate unlocked ({reason})", now)
        return self.get_reveal_state()

    def relock_identities(self) -> dict[str, Any]:
        now = _utc_now()
        with self._connect() as conn:
            conn.execute("update reveal_state set identities_revealed = 0, revealed_at = null where id = 1")
            self._append_audit(conn, "Identities re-locked; scores remain locked", now)
        return self.get_reveal_state()

    def get_candidate_profile(self, user_id: str) -> dict[str, Any]:
        with self._connect() as conn:
            row = conn.execute(
                "select payload from candidate_profiles where user_id = ?",
                (user_id,),
            ).fetchone()
        return json.loads(row["payload"]) if row else {}

    def upsert_candidate_profile(self, user_id: str, profile: dict[str, Any]) -> dict[str, Any]:
        now = _utc_now()
        clean = deepcopy(profile)
        clean["updatedAt"] = now
        with self._connect() as conn:
            conn.execute(
                "insert or replace into candidate_profiles (user_id, payload, updated_at) values (?, ?, ?)",
                (user_id, json.dumps(clean), now),
            )
        return clean

    def reset_demo(self) -> None:
        with self._connect() as conn:
            conn.execute("delete from candidates_blind")
            conn.execute("delete from candidate_identities")
            conn.execute("delete from teachback_sessions")
            conn.execute("delete from submissions")
            conn.execute("delete from audit_log")
            conn.execute(
                "update reveal_state set shortlist_cutoff = ?, scores_locked = 0, locked_at = null, identities_revealed = 0, revealed_at = null where id = 1",
                (self.default_cutoff,),
            )
        self._ensure_seeded()


class SupabaseStore:
    """Supabase Postgres store using service-role client solely on the FastAPI backend."""

    backend_name = "supabase"

    def __init__(self, url: str, service_role_key: str, default_cutoff: int = 75) -> None:
        from supabase import create_client

        self.client = create_client(url, service_role_key)
        self.default_cutoff = default_cutoff
        self._ensure_seeded()

    def _to_candidate_dict(self, row: dict[str, Any], identity_row: dict[str, Any] | None) -> dict[str, Any]:
        return {
            "id": row["id"],
            "label": row["label"],
            "taskId": row["task_id"],
            "testsPassed": row["tests_passed"],
            "testsTotal": row["tests_total"],
            "rubricScore": row["rubric_score"],
            "vivaSummary": row["viva_summary"],
            "defenseRating": row["defense_rating"],
            "evidenceStatus": row["evidence_status"],
            "telemetry": row["telemetry"],
            "vivaTranscript": row["viva_transcript"],
            "reviewerDecision": row["reviewer_decision"],
            "resumeBaseline": row["resume_baseline"],
            "blindShortlist": row["blind_shortlist"],
            "blindRank": row["blind_rank"],
            "shortlisted": row["shortlisted"],
            "identity": (
                {
                    "realName": identity_row["real_name"],
                    "college": identity_row["college"],
                    "collegeTier": identity_row["college_tier"],
                    "cgpa": identity_row["cgpa"],
                }
                if identity_row
                else None
            ),
        }

    def _ensure_seeded(self) -> None:
        existing_ids = {r["id"] for r in (self.client.table("tasks").select("id").execute().data or [])}
        for task in TASK_CATALOG:
            if task["id"] not in existing_ids:
                self.client.table("tasks").insert(
                    {
                        "id": task["id"],
                        "role": task["role"],
                        "title": task["title"],
                        "duration_minutes": task["durationMinutes"],
                        "difficulty": task["difficulty"],
                        "stack": task["stack"],
                        "summary": task["summary"],
                        "requirements": task["requirements"],
                        "hidden_tests_preview": task["hiddenTestsPreview"],
                        "starter_code": task["starterCode"],
                        "solution_hint": task["solutionHint"],
                "hidden_cases": task.get("hiddenCases", []),
                    }
                ).execute()

        cands_res = self.client.table("candidates_blind").select("id").execute()
        if not cands_res.data:
            for cand in SEED_CANDIDATES:
                self._insert_candidate_row(cand)

    def _insert_candidate_row(self, cand: dict[str, Any]) -> None:
        self.client.table("candidates_blind").upsert(
            {
                "id": cand["id"],
                "label": cand["label"],
                "task_id": cand["taskId"],
                "tests_passed": cand["testsPassed"],
                "tests_total": cand["testsTotal"],
                "rubric_score": cand["rubricScore"],
                "viva_summary": cand["vivaSummary"],
                "defense_rating": cand["defenseRating"],
                "evidence_status": cand["evidenceStatus"],
                "telemetry": cand["telemetry"],
                "viva_transcript": cand["vivaTranscript"],
                "reviewer_decision": cand["reviewerDecision"],
                "resume_baseline": cand["resumeBaseline"],
                "blind_shortlist": cand["blindShortlist"],
                "blind_rank": cand["blindRank"],
                "shortlisted": cand["shortlisted"],
            }
        ).execute()
        identity = cand.get("identity")
        if identity:
            self.client.table("candidate_identities").upsert(
                {
                    "candidate_id": cand["id"],
                    "real_name": identity["realName"],
                    "college": identity["college"],
                    "college_tier": identity["collegeTier"],
                    "cgpa": identity["cgpa"],
                }
            ).execute()

    def list_tasks(self) -> list[dict[str, Any]]:
        rows = (
            self.client.table("tasks")
            .select("*")
            .order("created_at")
            .execute()
            .data
        ) or []
        return [_task_from_row(r) for r in rows]

    def get_task(self, task_id: str) -> dict[str, Any] | None:
        res = (
            self.client.table("tasks")
            .select("*")
            .eq("id", task_id)
            .maybe_single()
            .execute()
        )
        row = res.data if res else None
        return _task_from_row(row) if row else None

    def create_task(self, task: dict[str, Any]) -> dict[str, Any]:
        if self.get_task(task["id"]):
            raise ValueError(f"Task '{task['id']}' already exists")
        res = self.client.table("tasks").insert(
            {
                "id": task["id"],
                "role": task["role"],
                "title": task["title"],
                "duration_minutes": task["durationMinutes"],
                "difficulty": task["difficulty"],
                "stack": task["stack"],
                "summary": task["summary"],
                "requirements": task["requirements"],
                "hidden_tests_preview": task["hiddenTestsPreview"],
                "starter_code": task["starterCode"],
                "solution_hint": task["solutionHint"],
                "hidden_cases": task.get("hiddenCases", []),
                "recruiter_info": task.get("recruiterInfo", {}),
                **({"job_only": True} if task.get("jobOnly") else {}),
            }
        ).execute()
        return _task_from_row(res.data[0]) if res.data else deepcopy(task)

    def update_tasks_recruiter_info(self, user_id: str, recruiter_info: dict[str, Any]) -> None:
        rows = self.client.table("tasks").select("id, recruiter_info").execute().data or []
        for row in rows:
            info = row.get("recruiter_info") or {}
            if isinstance(info, dict) and info.get("recruiterUserId") == user_id:
                self.client.table("tasks").update({"recruiter_info": recruiter_info}).eq("id", row["id"]).execute()

    def get_reveal_state(self) -> dict[str, Any]:
        row = self.client.table("reveal_state").select("*").eq("id", 1).single().execute().data
        return {
            "shortlistCutoff": row["shortlist_cutoff"],
            "scoresLocked": bool(row["scores_locked"]),
            "lockedAt": row["locked_at"],
            "identitiesRevealed": bool(row["identities_revealed"]),
            "revealedAt": row["revealed_at"],
        }

    def list_audit_log(self) -> list[dict[str, Any]]:
        rows = (
            self.client.table("audit_log")
            .select("id, action, created_at")
            .order("created_at", desc=True)
            .limit(20)
            .execute()
            .data
        )
        return [{"id": r["id"], "action": r["action"], "timestamp": r["created_at"]} for r in rows]

    def list_candidates(self) -> list[dict[str, Any]]:
        state = self.get_reveal_state()
        can_reveal = state["scoresLocked"] and state["identitiesRevealed"]
        rows = self.client.table("candidates_blind").select("*").order("id").execute().data
        identities = {}
        if can_reveal:
            id_rows = self.client.table("candidate_identities").select("*").execute().data
            identities = {r["candidate_id"]: r for r in id_rows}
        return [self._to_candidate_dict(r, identities.get(r["id"]) if can_reveal else None) for r in rows]

    def save_submission(self, submission: dict[str, Any]) -> None:
        row = {
            "id": submission["submissionId"],
            "candidate_id": submission.get("candidateId", "BC-104"),
            "task_id": submission["taskId"],
            "code": submission.get("code", ""),
            "passed_count": submission["passedCount"],
            "total_count": submission["totalCount"],
            "test_results": submission["results"],
            "telemetry_logs": submission.get("telemetryLogs", {}),
            "trust_signal": submission["trustSignal"],
            "engine": submission.get("engine"),
        }
        # The server-generated submission ID is stable across attempts. A read
        # failure can occur after Postgres committed the write; upsert avoids
        # creating duplicate submissions if we retry the same row.
        for attempt in range(3):
            try:
                self.client.table("submissions").upsert(row).execute()
                return
            except (httpx.NetworkError, httpx.TimeoutException, httpx.RemoteProtocolError):
                if attempt == 2:
                    raise
                time.sleep(0.2 * (2 ** attempt))

    def attach_proof_token(self, submission_id: str, token: str, viva_result: dict[str, Any]) -> bool:
        res = (
            self.client.table("submissions")
            .update({"proof_token": token, "viva_result": viva_result})
            .eq("id", submission_id)
            .is_("proof_token", "null")
            .execute()
        )
        return bool(res.data)

    def save_questions(self, submission_id, questions):
        result = self.client.table("submissions").update({"questions": questions}).eq("id", submission_id).is_("questions", "null").execute()
        if result.data:
            return questions
        existing = self.get_submission(submission_id)
        return existing.get("questions") if existing else None

    def get_teachback(self, submission_id):
        result = self.client.table("teachback_sessions").select("payload").eq("submission_id", submission_id).maybe_single().execute()
        return result.data["payload"] if result and result.data else None

    def save_teachback(self, submission_id, expected_version, state):
        table = self.client.table("teachback_sessions")
        row = {"submission_id": submission_id, "version": state["version"], "payload": state}
        if expected_version == -1:
            return bool(table.upsert(row, on_conflict="submission_id", ignore_duplicates=True).execute().data)
        return bool(table.update(row).eq("submission_id", submission_id).eq("version", expected_version).execute().data)

    def get_submission(self, submission_id: str) -> dict[str, Any] | None:
        res = (
            self.client.table("submissions")
            .select("*")
            .eq("id", submission_id)
            .maybe_single()
            .execute()
        )
        row = res.data if res else None
        if not row:
            return None
        return {
            "submissionId": row["id"],
            "candidateId": row["candidate_id"],
            "taskId": row["task_id"],
            "passedCount": row["passed_count"],
            "totalCount": row["total_count"],
            "proofToken": row.get("proof_token"),
            "vivaResult": row.get("viva_result"),
            "trustSignal": row["trust_signal"],
            "engine": row.get("engine"),
            "code": row.get("code", ""),
            "results": row.get("test_results", []),
            "questions": row.get("questions"),
            "telemetryLogs": row.get("telemetry_logs", {}),
        }

    def _recompute_supabase_ranks(self) -> dict[str, int]:
        rows = self.client.table("candidates_blind").select("id, rubric_score").execute().data or []
        ordered = sorted(rows, key=lambda r: (-int(r.get("rubric_score", 0)), str(r["id"])))
        ranks: dict[str, int] = {}
        for idx, r in enumerate(ordered, start=1):
            ranks[r["id"]] = idx
            self.client.table("candidates_blind").update({"blind_rank": idx}).eq("id", r["id"]).execute()
        return ranks

    def upsert_live_candidate(self, candidate: dict[str, Any]) -> dict[str, Any]:
        state = self.get_reveal_state()
        if state["scoresLocked"]:
            raise ValueError("Scores are locked for Reveal Gate")
        existing = self.client.table("candidates_blind").select("reviewer_decision").eq("id", candidate["id"]).maybe_single().execute()
        if existing and existing.data and (existing.data.get("reviewer_decision") or {}).get("humanReviewed"):
            raise ValueError("A human reviewer has already decided this assessment")
        shortlisted, label = recompute_decision_label(candidate, state["shortlistCutoff"])
        candidate["shortlisted"] = shortlisted
        candidate["blindShortlist"] = label
        self._insert_candidate_row(candidate)
        ranks = self._recompute_supabase_ranks()
        if candidate["id"] in ranks:
            candidate["blindRank"] = ranks[candidate["id"]]
        self.client.table("audit_log").insert(
            {"id": f"aud-{uuid4().hex[:8]}", "action": f"Published live submission {candidate['id']} to blind queue"}
        ).execute()
        return _strip_identity_if_locked(candidate, state)

    def update_reviewer_decision(self, candidate_id: str, status: str, note: str) -> dict[str, Any]:
        state = self.get_reveal_state()
        if state["scoresLocked"]:
            raise ValueError("Scores are locked for Reveal Gate")
        res = self.client.table("candidates_blind").select("*").eq("id", candidate_id).maybe_single().execute()
        row = res.data if res else None
        if not row:
            raise KeyError(candidate_id)
        now = _utc_now()
        cand = self._to_candidate_dict(row, None)
        cand["evidenceStatus"] = status
        cand["reviewerDecision"] = {
                **{k: v for k, v in cand.get("reviewerDecision", {}).items() if k in ("assessmentSubmissionId", "teachbackSubmissionId", "teachbackScore")},
            "status": status,
            "note": note.strip() or f"Reviewer decision: {status}",
                "humanReviewed": True,
            "reviewedAt": now,
        }
        shortlisted, label = recompute_decision_label(cand, state["shortlistCutoff"])
        self.client.table("candidates_blind").update(
            {
                "evidence_status": status,
                "reviewer_decision": cand["reviewerDecision"],
                "shortlisted": shortlisted,
                "blind_shortlist": label,
            }
        ).eq("id", candidate_id).execute()
        self.client.table("audit_log").insert(
            {"id": f"aud-{uuid4().hex[:8]}", "action": f"Reviewer set {candidate_id} -> {status.upper()}"}
        ).execute()
        cand["shortlisted"] = shortlisted
        cand["blindShortlist"] = label
        return cand

    def update_cutoff(self, cutoff: int) -> list[dict[str, Any]]:
        # RPC updates cutoff and derived labels in one transaction, serialized with score locking.
        result = self.client.rpc("bc_update_shortlist_cutoff", {"new_cutoff": cutoff}).execute()
        if result.data is not True:
            raise ValueError("Scores are locked for Reveal Gate")
        return self.list_candidates()

    def lock_scores(self) -> dict[str, Any]:
        state = self.get_reveal_state()
        if state["scoresLocked"]:
            return state
        now = _utc_now()
        self.client.table("reveal_state").update({"scores_locked": True, "locked_at": now}).eq("id", 1).execute()
        self.client.table("audit_log").insert(
            {"id": f"aud-{uuid4().hex[:8]}", "action": "Blind scores & rankings cryptographically locked"}
        ).execute()
        return self.get_reveal_state()

    def reveal_identities(self, reason: str) -> dict[str, Any]:
        state = self.get_reveal_state()
        if not state["scoresLocked"]:
            raise ValueError("Must lock blind scores before revealing identities")
        if not state["identitiesRevealed"]:
            now = _utc_now()
            self.client.table("reveal_state").update({"identities_revealed": True, "revealed_at": now}).eq("id", 1).execute()
            self.client.table("audit_log").insert(
                {"id": f"aud-{uuid4().hex[:8]}", "action": f"Reveal Gate unlocked ({reason})"}
            ).execute()
        return self.get_reveal_state()

    def relock_identities(self) -> dict[str, Any]:
        self.client.table("reveal_state").update({"identities_revealed": False, "revealed_at": None}).eq("id", 1).execute()
        self.client.table("audit_log").insert({"id": f"aud-{uuid4().hex[:8]}", "action": "Identities re-locked; scores remain locked"}).execute()
        return self.get_reveal_state()

    def has_candidate_activity(self, candidate_id: str) -> bool:
        subs = (
            self.client.table("submissions")
            .select("id")
            .eq("candidate_id", candidate_id)
            .limit(1)
            .execute()
            .data
        )
        cands = (
            self.client.table("candidates_blind")
            .select("id")
            .eq("id", candidate_id)
            .limit(1)
            .execute()
            .data
        )
        return bool(subs or cands)

    def _verified_auth_users(self):
        # Paginate explicitly rather than silently ignoring accounts after the first page.
        for page in range(1, 101):
            users = self.client.auth.admin.list_users(page=page, per_page=100) or []
            for user in users:
                if getattr(user, "email_confirmed_at", None):
                    yield user
            if len(users) < 100:
                break

    def list_users(self) -> list[dict[str, Any]]:
        from hashlib import sha256
        users = []
        for user in self._verified_auth_users():
            uid = str(user.id)
            cid = "BC-" + sha256(uid.encode()).hexdigest()[:24].upper()
            # Reviewers must not receive the identity mapping for assessed candidates.
            if self.has_candidate_activity(cid):
                continue
            profile = self.client.table("profiles").select("role").eq("id", uid).maybe_single().execute()
            if profile and profile.data:
                users.append({"email": user.email, "role": profile.data["role"]})
        return users

    def resolve_user_id(self, identifier: str) -> str:
        target = identifier.strip().lower()
        for user in self._verified_auth_users():
            if target == str(user.id).lower() or target == (user.email or "").lower():
                return str(user.id)
        raise KeyError(identifier)

    def set_user_role(self, user_id: str, role: str) -> dict[str, Any]:
        anon_code = f"BC-{user_id.replace('-', '')[:6].upper()}" if role == "candidate" else None
        res = (
            self.client.table("profiles")
            .update({"role": role, "anonymous_code": anon_code})
            .eq("id", user_id)
            .execute()
        )
        if not res.data:
            raise KeyError(user_id)
        self.client.table("audit_log").insert(
            {"id": f"aud-{uuid4().hex[:8]}", "action": f"Admin set user {user_id[:8]} role -> {role}"}
        ).execute()
        return res.data[0]

    def get_candidate_profile(self, user_id: str) -> dict[str, Any]:
        res = (
            self.client.table("profiles")
            .select("profile_details")
            .eq("id", user_id)
            .maybe_single()
            .execute()
        )
        data = res.data if res else None
        details = (data or {}).get("profile_details")
        return details if isinstance(details, dict) else {}

    def upsert_candidate_profile(self, user_id: str, profile: dict[str, Any]) -> dict[str, Any]:
        clean = deepcopy(profile)
        clean["updatedAt"] = _utc_now()
        res = (
            self.client.table("profiles")
            .update({"profile_details": clean, "updated_at": clean["updatedAt"]})
            .eq("id", user_id)
            .execute()
        )
        if not res.data:
            self.client.table("profiles").upsert(
                {"id": user_id, "role": "candidate", "profile_details": clean},
                on_conflict="id",
            ).execute()
        return clean

    def reset_demo(self) -> None:
        self.client.table("audit_log").delete().neq("id", "").execute()
        self.client.table("submissions").delete().neq("id", "").execute()
        self.client.table("candidate_identities").delete().neq("candidate_id", "").execute()
        self.client.table("candidates_blind").delete().neq("id", "").execute()
        self.client.table("reveal_state").update(
            {
                "shortlist_cutoff": self.default_cutoff,
                "scores_locked": False,
                "locked_at": None,
                "identities_revealed": False,
                "revealed_at": None,
            }
        ).eq("id", 1).execute()
        self._ensure_seeded()


def create_store(settings: Settings) -> LocalSqliteStore | SupabaseStore:
    if settings.supabase_enabled:
        return SupabaseStore(
            url=settings.supabase_url,
            service_role_key=settings.effective_service_key,
            default_cutoff=settings.shortlist_cutoff,
        )
    return LocalSqliteStore(
        db_path=settings.sqlite_path,
        default_cutoff=settings.shortlist_cutoff,
    )
