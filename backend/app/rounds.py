"""Task-scoped recruitment rounds. Legacy cohort is never reopened or rewritten."""
from copy import deepcopy
import hashlib
import hmac
import json
from uuid import uuid4

from fastapi import HTTPException
from .store import _utc_now, recompute_blind_ranks, recompute_decision_label

LEGACY = "legacy"

def require_round(store, task_id, user):
    task = store.get_task(task_id)
    if not task:
        raise HTTPException(404, "Assessment not found")
    owner = (task.get("recruiterInfo") or {}).get("recruiterUserId")
    if user.role == "recruiter" and owner and owner != user.id:
        raise HTTPException(404, "Assessment not found")
    return task

def empty_round(store):
    return dict(scoresLocked=False, lockedAt=None, identitiesRevealed=False,
                revealedAt=None, shortlistCutoff=store.default_cutoff, entries={}, auditLog=[])

def read_round(store, task_id):
    if store.backend_name == "supabase":
        rows = store.client.table("recruitment_rounds").select("version,payload").eq("id", task_id).execute().data
        return (rows[0]["version"], rows[0]["payload"]) if rows else (None, empty_round(store))
    with store._connect() as conn:
        row = conn.execute("select version,payload from recruitment_rounds where id=?", (task_id,)).fetchone()
        return (row["version"], json.loads(row["payload"])) if row else (None, empty_round(store))

def mutate_round(store, task_id, change):
    # A single compare-and-swap protects publication, cutoff, review and lock from races.
    for _ in range(6):
        version, state = read_round(store, task_id)
        change(state)
        if store.backend_name == "supabase":
            table = store.client.table("recruitment_rounds")
            if version is None:
                result = table.upsert({"id": task_id, "version": 1, "payload": state}, on_conflict="id", ignore_duplicates=True).execute()
            else:
                result = table.update({"version": version + 1, "payload": state}).eq("id", task_id).eq("version", version).execute()
            if result.data:
                return state
        else:
            with store._connect() as conn:
                if version is None:
                    cursor = conn.execute("insert or ignore into recruitment_rounds values (?,1,?)", (task_id, json.dumps(state)))
                else:
                    cursor = conn.execute("update recruitment_rounds set version=version+1,payload=? where id=? and version=?", (json.dumps(state), task_id, version))
                if cursor.rowcount == 1:
                    return state
    raise HTTPException(409, "Assessment changed; please retry")

def audit(state, action):
    state["auditLog"].insert(0, {"id": "aud-" + uuid4().hex, "action": action, "timestamp": _utc_now()})

def require_open(state):
    if state["scoresLocked"]:
        raise HTTPException(409, "This assessment round is closed; scores are locked")

def rank(state):
    entries = list(state["entries"].values())
    for c in entries:
        c["shortlisted"], c["blindShortlist"] = recompute_decision_label(c, state["shortlistCutoff"])
    recompute_blind_ranks(entries)

def alias(secret, task_id, base_id):
    return "BC-" + hmac.new(secret.encode(), (task_id + ":" + base_id).encode(), hashlib.sha256).hexdigest()[:24].upper()

def publish(store, task_id, candidate, secret):
    base_id = candidate["id"]
    def change(state):
        require_open(state)
        existing = state["entries"].get(base_id)
        if existing and existing["reviewerDecision"].get("humanReviewed"):
            raise HTTPException(409, "A human reviewer has already decided this assessment")
        row = deepcopy(candidate)
        row["id"] = alias(secret, task_id, base_id)
        row["label"] = "Candidate " + row["id"][3:11] + (" · " + row["label"].split(" · ", 1)[1] if " · " in row["label"] else "")
        state["entries"][base_id] = row
        rank(state)
        audit(state, "Published " + row["id"] + " for anonymous review")
    result = mutate_round(store, task_id, change)
    return {**result["entries"][base_id], "id": base_id, "identity": None}

def view(state, user, base_id=None):
    entries = state["entries"]
    if user.role == "candidate":
        candidates = [{**entries[base_id], "id": base_id, "identity": None}] if base_id in entries else []
    else:
        candidates = [{**c, "identity": c["identity"] if user.role == "recruiter" and state["scoresLocked"] and state["identitiesRevealed"] else None} for c in entries.values()]
    return {**{k:v for k,v in state.items() if k not in ("entries", "auditLog")}, "candidates": candidates,
            "auditLog": [] if user.role == "candidate" else state["auditLog"]}

def review(state, candidate_id, status, note):
    require_open(state)
    row = next((c for c in state["entries"].values() if c["id"] == candidate_id), None)
    if not row:
        raise HTTPException(404, "Candidate not found")
    row["evidenceStatus"] = status
    row["reviewerDecision"].update(status=status, note=note, reviewedAt=_utc_now(), humanReviewed=True)
    rank(state)
    audit(state, f"Reviewer set {candidate_id} -> {status.upper()}")

def cutoff(state, value):
    require_open(state)
    state["shortlistCutoff"] = value
    rank(state)
    audit(state, f"Shortlist cutoff changed to {value}")

def lock(state):
    if not state["scoresLocked"]:
        if not state["entries"]:
            raise HTTPException(409, "No candidates to lock yet")
        state.update(scoresLocked=True, lockedAt=_utc_now())
        audit(state, "Assessment scores and rankings locked")

def reveal(state, reason):
    if not state["scoresLocked"]:
        raise HTTPException(409, "Lock scores before revealing identities")
    if not state["identitiesRevealed"]:
        state.update(identitiesRevealed=True, revealedAt=_utc_now())
        audit(state, "Identities revealed: " + reason)

def relock(state):
    if state["identitiesRevealed"]:
        state.update(identitiesRevealed=False, revealedAt=None)
        audit(state, "Identities re-sealed; scores remain locked")
