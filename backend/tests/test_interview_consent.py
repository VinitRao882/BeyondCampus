"""Authorization and regression tests for the private, task-scoped invitation flow."""
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app import auth, rounds
from app.auth import AuthUser
from app.config import Settings
from app.main import create_app
from app.seed import TASK_BRIEF
from app.store import LocalSqliteStore


TASK = "task-fastapi-001"
Q = "?roundId=" + TASK
OTHER = "owned-consent-task"


def h(user):
    return {"Authorization": "Bearer " + user}


def base(user):
    return "BC-" + sha256(user.encode()).hexdigest()[:24].upper()


@pytest.fixture
def setup(tmp_path, monkeypatch):
    cfg = Settings(_env_file=None, sqlite_path=str(tmp_path / "consent.db"),
                   auth_required=True, supabase_url="https://synthetic.invalid",
                   supabase_anon_key="synthetic")
    roles = {"alice": "candidate", "bob": "candidate", "charlie": "candidate",
             "dave": "candidate", "eve": "candidate", "r1": "recruiter",
             "r2": "recruiter", "reviewer": "reviewer"}
    monkeypatch.setattr(auth, "_verify_supabase_jwt",
                        lambda token, _: AuthUser(token, None, roles[token], token))
    store = LocalSqliteStore(cfg.sqlite_path)
    store.create_task(dict(TASK_BRIEF, id=OTHER, recruiterInfo={
        "companyName": "Synthetic", "recruiterUserId": "r1"}))
    aliases = {}
    for who, score, status in [("alice", 92, "verified"), ("bob", 91, "cleared"),
                               ("charlie", 90, "verified"), ("dave", 50, "verified"),
                               ("eve", 99, "flagged")]:
        row = dict(id=base(who), taskId=TASK, label="Candidate", identity={"realName": who+" private"},
                   rubricScore=score, evidenceStatus=status, reviewerDecision={})
        rounds.publish(store, TASK, row, cfg.proof_signing_secret)
        aliases[who] = rounds.alias(cfg.proof_signing_secret, TASK, base(who))
    return TestClient(create_app(cfg, store)), store, aliases


def invite(client, alias, recruiter="r1", q=Q):
    return client.post("/api/v1/recruiter/invitations"+q, headers=h(recruiter),
                       json={"candidateId": alias})


def lock(client):
    assert client.post("/api/v1/recruiter/lock-scores"+Q, headers=h("reviewer")).status_code == 200


def row(client, alias, recruiter="r1", q=Q):
    response = client.get("/api/v1/state"+q, headers=h(recruiter))
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    return next(c for c in response.json()["candidates"] if c["id"] == alias)


def inbox(client, user):
    result = client.get("/api/v1/candidate/invitations", headers=h(user))
    assert result.status_code == 200
    assert result.headers["cache-control"] == "no-store"
    return result.json()


def respond(client, invite_id, user, decision="accepted", q=Q):
    return client.post("/api/v1/candidate/invitations/"+invite_id+"/respond"+q,
                       headers=h(user), json={"decision": decision})


def test_invitation_requires_locked_shortlist_and_role(setup):
    client, _, aliases = setup
    assert invite(client, aliases["alice"]).status_code == 409
    lock(client)
    assert invite(client, aliases["dave"]).status_code == 409
    assert invite(client, aliases["eve"]).status_code == 409
    assert invite(client, "unknown").status_code == 404
    assert invite(client, base("alice")).status_code == 404
    assert invite(client, aliases["alice"], "reviewer").status_code == 403
    assert invite(client, aliases["alice"], "alice").status_code == 403
    assert invite(client, aliases["alice"], "r2", "?roundId="+OTHER).status_code == 404
    assert client.post("/api/v1/recruiter/invitations"+Q, json={"candidateId":aliases["alice"]}).status_code == 401
    assert invite(client, aliases["alice"], q="?roundId=legacy").status_code == 404


def test_accepted_only_for_inviting_recruiter_and_no_internal_data(setup):
    client, store, aliases = setup
    lock(client)
    for who in ("alice", "bob", "charlie"):
        assert invite(client, aliases[who]).status_code == 200
    alice = inbox(client, "alice")
    assert len(alice) == 1 and alice[0]["status"] == "pending"
    iid = alice[0]["id"]
    assert "candidateKey" not in alice[0] and "recruiterId" not in alice[0]
    assert not inbox(client, "dave")
    assert invite(client, aliases["alice"]).status_code == 200
    assert len(inbox(client, "alice")) == 1
    assert row(client, aliases["alice"])["identity"] is None
    assert client.post("/api/v1/recruiter/reveal"+Q, headers=h("r1"), json={"reason":"try bypass"}).status_code == 409
    assert respond(client, iid, "bob").status_code == 404
    assert respond(client, iid, "r1").status_code == 403
    assert respond(client, iid, "reviewer").status_code == 403
    assert respond(client, iid, "alice", q="?roundId="+OTHER).status_code == 404
    assert respond(client, iid, "alice", "invalid").status_code == 422
    assert respond(client, iid, "alice").status_code == 200
    assert respond(client, iid, "alice").status_code == 200  # idempotent
    assert respond(client, iid, "alice", "declined").status_code == 409
    assert respond(client, inbox(client, "bob")[0]["id"], "bob", "declined").status_code == 200
    assert respond(client, inbox(client, "bob")[0]["id"], "bob").status_code == 409
    assert row(client, aliases["alice"])["identity"]["realName"] == "alice private"
    assert row(client, aliases["bob"])["identity"] is None
    assert row(client, aliases["charlie"])["identity"] is None
    assert row(client, aliases["alice"], "r2")["identity"] is None
    assert "invitation" not in row(client, aliases["alice"], "r2")
    assert row(client, aliases["alice"], "reviewer")["identity"] is None
    assert "invitation" not in row(client, aliases["alice"], "reviewer")
    response = client.get("/api/v1/state"+Q, headers=h("r1")).json()
    assert "invitations" not in response and "entries" not in response
    assert all("_recruiterId" not in e for e in response["auditLog"])
    assert client.get("/api/v1/candidates"+Q, headers=h("r2")).json()[0]["identity"] is None
    assert client.get("/api/v1/state"+Q, headers=h("alice")).json()["candidates"][0]["identity"] is None
    _, persisted = rounds.read_round(store, TASK)
    assert persisted["scoresLocked"]
    assert persisted["entries"][base("alice")]["rubricScore"] == 92
    assert persisted["entries"][base("bob")]["reviewerDecision"] == {}
    # Independent recruiter consent required on shared platform task.
    assert invite(client, aliases["alice"], "r2").status_code == 200
    second = next(i for i in inbox(client,"alice") if i["id"] != iid)
    assert row(client, aliases["alice"], "r2")["identity"] is None
    assert respond(client, second["id"], "alice").status_code == 200
    assert row(client, aliases["alice"], "r2")["identity"] is not None
    assert client.post("/api/v1/recruiter/relock"+Q, headers=h("r1")).status_code == 200
    assert row(client, aliases["alice"])["identity"] is None
    assert row(client, aliases["alice"], "r2")["identity"] is not None
    assert client.post("/api/v1/recruiter/reveal"+Q, headers=h("r1"), json={"reason":"panel"}).status_code == 200
    assert row(client, aliases["alice"])["identity"] is not None
    assert row(client, aliases["bob"])["identity"] is None


def test_expiry_and_legacy_flags_never_grant_access(setup):
    client, store, aliases = setup
    lock(client)
    assert invite(client, aliases["charlie"]).status_code == 200
    iid = inbox(client, "charlie")[0]["id"]
    # Simulate aged persisted data without sleeping; old global flag is also set.
    def age(state):
        state["invitations"][iid]["expiresAt"] = (datetime.now(timezone.utc)-timedelta(seconds=1)).isoformat()
        state["identitiesRevealed"] = True
    rounds.mutate_round(store, TASK, age)
    assert inbox(client, "charlie")[0]["status"] == "expired"
    assert row(client, aliases["charlie"])["invitation"]["status"] == "expired"
    assert respond(client, iid, "charlie").status_code == 409
    assert row(client, aliases["charlie"])["identity"] is None
    assert row(client, aliases["alice"])["identity"] is None
    assert invite(client, aliases["charlie"]).status_code == 200
    assert len(inbox(client,"charlie")) == 2
    assert respond(client, iid, "charlie").status_code == 409


def test_simultaneous_accept_decline_only_one_wins(setup):
    client, store, aliases = setup
    lock(client)
    assert invite(client, aliases["alice"]).status_code == 200
    iid = inbox(client, "alice")[0]["id"]
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda d: respond(client, iid, "alice", d), ["accepted", "declined"]))
    assert sorted(r.status_code for r in results) == [200, 409]
    status = inbox(client, "alice")[0]["status"]
    assert bool(row(client, aliases["alice"])["identity"]) == (status == "accepted")
    assert rounds.read_round(store, TASK)[1]["scoresLocked"]


def test_legacy_live_identity_stays_sealed_but_seed_demo_remains(setup):
    from copy import deepcopy
    from app.seed import SEED_CANDIDATES
    client, store, _ = setup
    old = deepcopy(SEED_CANDIDATES[0])
    old.update(id=base("alice"), identity={"realName": "Legacy private"})
    store.upsert_live_candidate(old)
    store.lock_scores()
    store.reveal_identities("previous historical flag")
    for path in ("/api/v1/candidates", "/api/v1/state?roundId=legacy"):
        payload = client.get(path, headers=h("r1")).json()
        candidates = payload["candidates"] if isinstance(payload, dict) else payload
        assert all(c["id"] != base("alice") for c in candidates)
        assert next(c for c in candidates if c["id"] not in {"BC-101", "BC-102", "BC-103"})["identity"] is None
        assert next(c for c in candidates if c["id"] == "BC-101")["identity"] is not None


def test_shared_controls_and_owned_controls_are_isolated(setup):
    client, store, aliases = setup
    for who in ("r1", "r2"):
        assert not client.get("/api/v1/state"+Q, headers=h(who)).json()["canManageScores"]
        assert client.patch("/api/v1/recruiter/cutoff"+Q, headers=h(who), json={"cutoff": 40}).status_code == 403
        assert client.post("/api/v1/recruiter/lock-scores"+Q, headers=h(who)).status_code == 403
    assert client.get("/api/v1/state"+Q, headers=h("reviewer")).json()["canManageScores"]
    owned = "?roundId="+OTHER
    assert client.get("/api/v1/state"+owned, headers=h("r1")).json()["canManageScores"]
    assert client.post("/api/v1/recruiter/lock-scores"+owned, headers=h("r2")).status_code == 404
    assert client.post("/api/v1/recruiter/lock-scores"+owned, headers=h("reviewer")).status_code == 403
    assert client.patch("/api/v1/recruiter/cutoff"+owned, headers=h("r1"), json={"cutoff": 40}).status_code == 200
    owned_row = dict(rounds.read_round(store, TASK)[1]["entries"][base("alice")], id=base("alice"), taskId=OTHER)
    rounds.publish(store, OTHER, owned_row, Settings(_env_file=None).proof_signing_secret)
    assert client.post("/api/v1/recruiter/lock-scores"+owned, headers=h("r1")).status_code == 200
    assert not rounds.read_round(store, TASK)[1]["scoresLocked"]
    lock(client)
    assert invite(client, aliases["alice"]).status_code == 200
    assert client.patch("/api/v1/recruiter/cutoff"+Q, headers=h("reviewer"), json={"cutoff": 40}).status_code == 409


def test_flag_sticky_and_staff_projection_preserves_private_evidence(setup):
    client, store, aliases = setup
    _, before = rounds.read_round(store, TASK)
    previous = before["entries"][base("eve")]
    clean = dict(previous, id=base("eve"), evidenceStatus="verified",
                 identity={"realName": "Eve Synthetic", "college": "Example College"},
                 vivaTranscript=[{"q": "Explain", "a": "I am Eve from Example College"}],
                 reviewerDecision={"status":"verified", "assessmentSubmissionId":"private-proof-id",
                                   "teachbackSubmissionId":"private-proof-id", "teachbackScore":80})
    secret = Settings(_env_file=None).proof_signing_secret
    rounds.publish(store, TASK, clean, secret)
    actual = rounds.read_round(store, TASK)[1]["entries"][base("eve")]
    aid = actual["id"]
    assert actual["evidenceStatus"] == "flagged" and not actual["shortlisted"]
    assert actual["reviewerDecision"]["assessmentSubmissionId"] == "private-proof-id"
    for who in ("r1", "reviewer"):
        projected = row(client, aid, who)
        assert projected["identity"] is None and projected["reviewerDecision"]["hasTeachback"]
        assert "private-proof-id" not in str(projected)
        assert "Eve" not in str(projected["vivaTranscript"])
        assert "Example College" not in str(projected["vivaTranscript"])
    own = client.get("/api/v1/state"+Q, headers=h("eve")).json()["candidates"][0]
    assert own["reviewerDecision"]["assessmentSubmissionId"] == "private-proof-id"
    assert client.patch("/api/v1/reviewer/candidates/"+aid+Q, headers=h("reviewer"), json={"status":"cleared","note":"Human reviewed"}).status_code == 200
    with pytest.raises(HTTPException) as e:
        rounds.publish(store, TASK, clean, secret)
    assert e.value.status_code == 409
    lock(client)
    with pytest.raises(HTTPException) as e:
        rounds.publish(store, TASK, dict(clean, id=base("new")), secret)
    assert e.value.status_code == 409


def test_legacy_reserved_identifier(setup):
    client, store, _ = setup
    payload = dict(TASK_BRIEF, id="legacy")
    assert client.post("/api/v1/tasks", headers=h("r1"), json=payload).status_code == 422
    assert store.get_task("legacy") is None
