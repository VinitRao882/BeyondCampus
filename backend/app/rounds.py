"""Task-scoped recruitment rounds. Legacy cohort is never reopened or rewritten."""
from copy import deepcopy
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import json
from uuid import uuid4

from fastapi import HTTPException
from .store import _utc_now, recompute_blind_ranks, recompute_decision_label
from .security import person_identifiers, redact_identity_text

LEGACY = "legacy"

def require_round(store, task_id, user):
    if task_id == LEGACY:
        raise HTTPException(404, "Assessment not found")
    task = store.get_task(task_id)
    if not task:
        raise HTTPException(404, "Assessment not found")
    if task.get("jobOnly") and not read_round(store, task_id)[1].get("jobId"):
        raise HTTPException(404, "Assessment not found")
    owner = (task.get("recruiterInfo") or {}).get("recruiterUserId")
    if user.role == "recruiter" and owner and owner != user.id:
        raise HTTPException(404, "Assessment not found")
    return task

def can_manage_scores(task, user):
    owner = (task.get("recruiterInfo") or {}).get("recruiterUserId")
    # Shared cohorts are controlled by human platform reviewers, not whichever
    # recruiter happens to arrive first. The unauthenticated local demo remains usable.
    if owner:
        return user.role == "recruiter" and user.id == owner
    return user.role == "reviewer" or (user.role == "recruiter" and user.id == "local-demo")


def require_score_manager(task, user):
    if not can_manage_scores(task, user):
        raise HTTPException(403, "Shared assessment scores are managed by a reviewer")


def blind_projection(row):
    candidate = deepcopy(row)
    identity = candidate.pop("identity", None) or {}
    identifiers = [*person_identifiers(identity.get("realName")), identity.get("college"),
                   identity.get("portfolioUrl"), identity.get("city")]
    decision = candidate.get("reviewerDecision", {})
    # Submission linkage is private. TeachBack is fetched by the round alias.
    decision.pop("assessmentSubmissionId", None)
    if decision.pop("teachbackSubmissionId", None):
        decision["hasTeachback"] = True
    for field in ("vivaSummary", "vivaTranscript", "reviewerDecision"):
        if field in candidate:
            candidate[field] = redact_identity_text(candidate[field], identifiers)
    candidate["identity"] = None
    return candidate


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

def publish(store, task_id, candidate, secret, validate=None):
    base_id = candidate["id"]
    def change(state):
        require_open(state)
        if validate:
            validate(state)
        existing = state["entries"].get(base_id)
        if existing and existing["reviewerDecision"].get("humanReviewed"):
            raise HTTPException(409, "A human reviewer has already decided this assessment")
        row = deepcopy(candidate)
        if existing and existing.get("evidenceStatus") == "flagged":
            # Retakes may update the assessment and proof, never clear a published flag.
            row["evidenceStatus"] = "flagged"
            row["reviewerDecision"].update(status="flagged", note="Prior published integrity flag retained; human review required.")
            previous_telemetry = existing.get("telemetry") or {}
            old_events = previous_telemetry.get("flaggedEvents", [])
            current_telemetry = row.setdefault("telemetry", {})
            for field in ("pasteBursts", "maxPasteLength"):
                current_telemetry[field] = max(current_telemetry.get(field, 0), previous_telemetry.get(field, 0))
            new_events = current_telemetry.setdefault("flaggedEvents", [])
            seen = {event.get("id") for event in new_events}
            new_events.extend(deepcopy(event) for event in old_events if event.get("id") not in seen)
        row["id"] = alias(secret, task_id, base_id)
        row["label"] = "Candidate " + row["id"][3:11] + (" · " + row["label"].split(" · ", 1)[1] if " · " in row["label"] else "")
        state["entries"][base_id] = row
        rank(state)
        audit(state, "Published " + row["id"] + " for anonymous review")
    result = mutate_round(store, task_id, change)
    return {**result["entries"][base_id], "id": base_id, "identity": None}

def invitation_status(invite, now=None):
    now = now or datetime.now(timezone.utc)
    if invite["status"] == "pending" and now >= datetime.fromisoformat(invite["expiresAt"]):
        return "expired"
    return invite["status"]


def public_invitation(invite):
    # Never serialize internal account IDs or the storage key for a candidate.
    return {**{k: invite[k] for k in (
        "id", "candidateAlias", "roundId", "taskTitle", "recruiterName",
        "companyName", "createdAt", "expiresAt", "respondedAt"
    )}, "status": invitation_status(invite)}


def invite_candidate(state, task_id, task, recruiter, candidate_alias, recruiter_info):
    if not state["scoresLocked"]:
        raise HTTPException(409, "Lock scores before inviting candidates")
    base_id, row = next(((key, c) for key, c in state["entries"].items()
                         if c["id"] == candidate_alias), (None, None))
    if not row:
        raise HTTPException(404, "Candidate not found")
    if not row["shortlisted"] or row["evidenceStatus"] == "flagged":
        raise HTTPException(409, "Only shortlisted, unflagged candidates may be invited")
    invites = state.setdefault("invitations", {})
    existing = next((i for i in invites.values() if i["recruiterId"] == recruiter.id
                     and i["candidateKey"] == base_id and invitation_status(i) != "expired"), None)
    if existing:
        # Repeated submissions are idempotent; a decline cannot be overridden.
        return
    now = datetime.now(timezone.utc)
    invite_id = uuid4().hex
    invites[invite_id] = {
        "id": invite_id, "roundId": task_id, "taskTitle": task["title"],
        "candidateKey": base_id, "candidateAlias": candidate_alias,
        "recruiterId": recruiter.id, "recruiterName": recruiter_info["recruiterName"],
        "companyName": recruiter_info["companyName"], "status": "pending",
        "createdAt": now.isoformat(), "expiresAt": (now + timedelta(days=7)).isoformat(),
        "respondedAt": None, "visible": False, "visibleAt": None,
    }
    consent_audit(state, recruiter.id, {"en": f"Interview invitation sent to {candidate_alias}", "hi": f"{candidate_alias} को साक्षात्कार निमंत्रण भेजा"})


def consent_audit(state, recruiter_id, action):
    audit(state, action)
    state["auditLog"][0]["_recruiterId"] = recruiter_id


def respond_invitation(state, invite_id, candidate_key, decision):
    invite = state.get("invitations", {}).get(invite_id)
    if not invite or invite["candidateKey"] != candidate_key:
        raise HTTPException(404, "Invitation not found")
    if not state["scoresLocked"]:
        raise HTTPException(409, "Assessment scores are not locked")
    status = invitation_status(invite)
    if status == decision:
        return  # Safe retry after a lost response.
    if status != "pending":
        raise HTTPException(409, "Invitation is no longer pending")
    now = _utc_now()
    invite.update(status=decision, respondedAt=now, visible=decision == "accepted",
                  visibleAt=now if decision == "accepted" else None)
    consent_audit(state, invite["recruiterId"],
                  {"en": f"{invite['candidateAlias']} {decision} interview invitation",
                   "hi": f"{invite['candidateAlias']} ने साक्षात्कार निमंत्रण " + ("स्वीकार किया" if decision == "accepted" else "अस्वीकार किया")})


def candidate_invitations(store, candidate_key):
    # Existing private round storage is authoritative; this is a small hackathon
    # catalog. No new table, client grants, or identity index is needed.
    result = []
    for task in store.list_tasks():
        _, state = read_round(store, task["id"])
        result.extend(public_invitation(i) for i in state.get("invitations", {}).values()
                      if i["candidateKey"] == candidate_key)
    return sorted(result, key=lambda i: i["createdAt"], reverse=True)


def view(state, user, base_id=None):
    entries = state["entries"]
    # Existing round-wide reveal flags never grant access to live identities.
    # Only a durable consent record for this exact recruiter/candidate can.
    candidates = []
    for key, row in entries.items():
        if user.role == "candidate" and key != base_id:
            continue
        candidate = {**row, "identity": None} if user.role == "candidate" else blind_projection(row)
        if user.role == "candidate":
            candidate["id"] = base_id
        elif user.role == "recruiter":
            invites = [i for i in state.get("invitations", {}).values()
                       if i["recruiterId"] == user.id and i["candidateKey"] == key]
            latest = max(invites, key=lambda i: i["createdAt"], default=None)
            if latest:
                candidate["invitation"] = public_invitation(latest)
                if (state["scoresLocked"] and invitation_status(latest) == "accepted"
                        and latest["visible"]):
                    candidate["identity"] = row["identity"]
        candidates.append(candidate)
    visible = any(c["identity"] is not None for c in candidates)
    revealed_at = max((i.get("visibleAt") or i["respondedAt"] or ""
                       for i in state.get("invitations", {}).values()
                       if user.role == "recruiter" and i["recruiterId"] == user.id
                       and i["status"] == "accepted" and i["visible"]), default="") if visible else ""
    events = [{k: v for k, v in event.items() if k != "_recruiterId"}
              for event in state["auditLog"]
              if user.role != "candidate"
              and (not event.get("_recruiterId") or user.role == "reviewer"
                   or event["_recruiterId"] == user.id)]
    return {"scoresLocked": state["scoresLocked"], "lockedAt": state["lockedAt"],
            "shortlistCutoff": state["shortlistCutoff"], "identitiesRevealed": visible,
            "revealedAt": revealed_at or None, "candidates": candidates, "auditLog": events}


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

def reveal(state, recruiter_id, reason):
    if not state["scoresLocked"]:
        raise HTTPException(409, "Lock scores before revealing identities")
    accepted = [i for i in state.get("invitations", {}).values()
                if i["recruiterId"] == recruiter_id and invitation_status(i) == "accepted"]
    if not accepted:
        raise HTTPException(409, "Candidate acceptance is required before revealing identities")
    changed = [i for i in accepted if not i["visible"]]
    for invite in changed:
        invite.update(visible=True, visibleAt=_utc_now())
    if changed:
        consent_audit(state, recruiter_id, {"en":"Consented identities revealed", "hi":"सहमति वाली पहचान दिखाई गई"})


def relock(state, recruiter_id):
    changed = False
    for invite in state.get("invitations", {}).values():
        if invite["recruiterId"] == recruiter_id and invite["visible"]:
            invite["visible"] = False
            changed = True
    if changed:
        consent_audit(state, recruiter_id, {"en":"Consented identities re-sealed; scores remain locked", "hi":"सहमति वाली पहचान फिर गोपनीय; स्कोर लॉक हैं"})
