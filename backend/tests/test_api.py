from pathlib import Path
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.seed import TASK_BRIEF
from app.store import LocalSqliteStore


FIXED_CODE = '''from fastapi import FastAPI, HTTPException

app = FastAPI()

USERS_DB = {}

@app.get("/users/{user_id}/invoice-summary")
def get_invoice_summary(user_id: str):
    if user_id not in USERS_DB:
        raise HTTPException(status_code=404, detail="User not found")
    invoices = USERS_DB[user_id]
    paid = [inv["amount"] for inv in invoices if inv["status"] == "paid"]
    total_paid = sum(paid)
    average_invoice = total_paid / len(paid) if paid else 0.0
    return {
        "user_id": user_id,
        "paid_count": len(paid),
        "total_paid": round(total_paid, 2),
        "average_invoice": round(average_invoice, 2),
    }
'''


def make_client(tmp_path: Path) -> TestClient:
    db_file = tmp_path / "test_bc.db"
    settings = Settings(
        _env_file=None,
        sqlite_path=str(db_file),
        supabase_url="",
        supabase_service_role_key="",
        auth_required=False,
    )
    store = LocalSqliteStore(str(db_file))
    return TestClient(create_app(settings=settings, store=store))


def test_health_and_real_python_evaluator(tmp_path: Path):
    client = make_client(tmp_path)
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json()["store"] == "sqlite-local"

    broken = client.post("/api/v1/submissions/run", json={"code": TASK_BRIEF["starterCode"]})
    assert broken.status_code == 200
    assert broken.json()["passedCount"] < 5

    fixed = client.post("/api/v1/submissions/run", json={"code": FIXED_CODE})
    assert fixed.status_code == 200
    assert fixed.json()["passedCount"] == 5
    assert fixed.json()["trustSignal"] == "verified"


def test_viva_redaction_and_jws_verification(tmp_path: Path):
    client = make_client(tmp_path)
    assessment = client.post("/api/v1/submissions/run", json={"code": FIXED_CODE}).json()
    viva = client.post(
        "/api/v1/viva/submit",
        json={
            "submissionId": assessment["submissionId"],
            "passedCount": 5,
            "totalCount": 5,
            "answers": {
                "vq-1": "At IIT Bombay I use HTTPException 404 instead of KeyError 500.",
                "vq-2": "Filter status == paid and return 0.0 when empty; email test@example.com.",
            },
        },
    )
    assert viva.status_code == 200
    body = viva.json()
    assert "[REDACTED-INSTITUTION]" in body["redactedAnswers"]["vq-1"]
    assert "[REDACTED-EMAIL]" in body["redactedAnswers"]["vq-2"]
    assert body["rubricScore"] >= 90

    verify_ok = client.post("/api/v1/proof/verify", json={"token": body["token"]})
    assert verify_ok.json()["valid"] is True

    parts = body["token"].split(".")
    verify_bad = client.post("/api/v1/proof/verify", json={"token": f"{parts[0]}.{parts[1]}x.{parts[2]}"})
    assert verify_bad.json()["valid"] is False


def test_reveal_gate_enforces_lock_before_identity_disclosure(tmp_path: Path):
    client = make_client(tmp_path)

    # Before Reveal Gate, identities must be strictly null
    cands = client.get("/api/v1/candidates").json()
    assert all(c["identity"] is None for c in cands)

    # Cannot reveal before locking scores
    premature = client.post("/api/v1/recruiter/reveal", json={"reason": "Test"})
    assert premature.status_code == 409

    # Lock scores, then reveal
    assert client.post("/api/v1/recruiter/lock-scores").status_code == 200
    revealed = client.post("/api/v1/recruiter/reveal", json={"reason": "Panel review"})
    assert revealed.status_code == 200
    assert all(c["identity"] is not None for c in revealed.json()["candidates"])

    # Reviewer edits blocked once locked
    blocked = client.patch("/api/v1/reviewer/candidates/BC-103", json={"status": "verified", "note": "Late edit"})
    assert blocked.status_code == 409


def test_auth_required_blocks_unauthenticated_requests(tmp_path: Path):
    db_file = tmp_path / "auth_bc.db"
    settings = Settings(
        _env_file=None,
        sqlite_path=str(db_file),
        supabase_url="",
        supabase_service_role_key="",
        auth_required=True,
    )
    store = LocalSqliteStore(str(db_file))
    client = TestClient(create_app(settings=settings, store=store))

    assert client.get("/api/v1/health").status_code == 200
    assert client.get("/api/v1/candidates").status_code == 401
    assert client.post("/api/v1/recruiter/lock-scores").status_code == 401


def test_evaluator_blocks_dangerous_imports(tmp_path: Path):
    client = make_client(tmp_path)
    malicious = client.post(
        "/api/v1/submissions/run",
        json={"code": "import os\ndef get_invoice_summary(u):\n    os.system('echo pwn')\n"},
    )
    assert malicious.status_code == 200
    body = malicious.json()
    assert body["passedCount"] == 0
    assert "Blocked import" in body["results"][0]["detail"]


def test_task_catalog_proof_token_persistence_and_rate_limit(tmp_path: Path):
    db_file = tmp_path / "prod_bc.db"
    settings = Settings(
        _env_file=None,
        sqlite_path=str(db_file),
        supabase_url="",
        supabase_service_role_key="",
        auth_required=False,
        rate_limit_per_minute=2,
    )
    store = LocalSqliteStore(str(db_file))
    client = TestClient(create_app(settings=settings, store=store))

    tasks = client.get("/api/v1/tasks")
    assert tasks.status_code == 200
    assert len(tasks.json()) == 3
    assert client.get("/api/v1/tasks/task-does-not-exist").status_code == 404

    run_res = client.post("/api/v1/submissions/run", json={"code": FIXED_CODE})
    assert run_res.status_code == 200
    sub_id = run_res.json()["submissionId"]

    viva_res = client.post(
        "/api/v1/viva/submit",
        json={
            "submissionId": sub_id,
            "passedCount": 5,
            "totalCount": 5,
            "answers": {
                "vq-1": "KeyError raises 500 so we raise HTTPException 404.",
                "vq-2": "Filter status == paid and return 0.0 when empty.",
            },
        },
    )
    assert viva_res.status_code == 200
    saved = store.get_submission(sub_id)
    assert saved is not None
    assert saved["proofToken"] == viva_res.json()["token"]

    # Second submission passes; third within 60s hits 429 rate limit
    assert client.post("/api/v1/submissions/run", json={"code": FIXED_CODE}).status_code == 200
    limited = client.post("/api/v1/submissions/run", json={"code": FIXED_CODE})
    assert limited.status_code == 429

def test_proof_requires_completed_owned_submission_and_uses_stored_scores(tmp_path: Path):
    client = make_client(tmp_path)
    assert client.post("/api/v1/viva/submit", json={"answers": {}}).status_code == 422
    assert client.post("/api/v1/viva/submit", json={"submissionId": "missing"}).status_code == 404
    assessment = client.post("/api/v1/submissions/run", json={
        "code": TASK_BRIEF["starterCode"], "candidateId": "BC-101",
        "telemetryLogs": {"flaggedPastes": 1},
    }).json()
    sub_id = assessment["submissionId"]
    assert client.post("/api/v1/candidates/publish-live", json={"submissionId": sub_id}).status_code == 409
    viva = client.post("/api/v1/viva/submit", json={
        "submissionId": sub_id, "candidateId": "BC-101", "passedCount": 5,
        "totalCount": 5, "flaggedPastes": 0, "answers": {},
    }).json()
    claims = viva["claims"]
    assert claims["sub"] == "BC-104"
    assert claims["testsPassed"] == assessment["passedCount"] < 5
    assert claims["evidenceStatus"] == "flagged"
    assert claims["submissionId"] == sub_id
    assert client.post("/api/v1/proof/verify", json={"token": viva["token"]}).json()["valid"]
    published = client.post("/api/v1/candidates/publish-live", json={
        "submissionId": sub_id, "candidateId": "BC-101", "passedCount": 5, "vivaScore": 30,
        "answers": {"vq-1": "Unstored transcript"},
    })
    assert published.status_code == 200
    assert published.json()["id"] == "BC-104"
    assert published.json()["rubricScore"] == claims["rubricScore"]
    assert published.json()["evidenceStatus"] == "flagged"
    assert "Unstored transcript" not in published.json()["vivaSummary"]
    reviewed = client.patch("/api/v1/reviewer/candidates/BC-104", json={"status": "cleared", "note": "Human approved"})
    assert reviewed.status_code == 200
    assert client.post("/api/v1/candidates/publish-live", json={"submissionId": sub_id}).status_code == 409


def test_other_account_cannot_use_submission(tmp_path: Path):
    from app.auth import AuthUser
    from app.config import get_settings
    from app import auth
    cfg = Settings(_env_file=None, sqlite_path=str(tmp_path / "owners.db"), auth_required=True,
                   supabase_url="https://synthetic.invalid", supabase_anon_key="synthetic")
    app = create_app(cfg, LocalSqliteStore(cfg.sqlite_path))
    original = auth._verify_supabase_jwt
    try:
        auth._verify_supabase_jwt = lambda token, settings: AuthUser(token, None, "candidate")
        client = TestClient(app)
        one = {"Authorization": "Bearer synthetic-account-one"}
        two = {"Authorization": "Bearer synthetic-account-two"}
        res = client.post("/api/v1/submissions/run", headers=one, json={"code": FIXED_CODE})
        assert res.status_code == 200
        sub_id = res.json()["submissionId"]
        assert client.post("/api/v1/viva/submit", headers=two, json={"submissionId": sub_id}).status_code == 404
        assert client.post("/api/v1/candidates/publish-live", headers=two, json={"submissionId": sub_id}).status_code == 404
        assert client.post("/api/v1/viva/submit", headers=one, json={"submissionId": sub_id}).status_code == 200
    finally:
        auth._verify_supabase_jwt = original


def test_multitask_evaluators_and_dunder_escape_blocking(tmp_path: Path):
    client = make_client(tmp_path)

    # AST guard blocks __subclasses__ and getattr sandbox escapes
    escape = client.post(
        "/api/v1/submissions/run",
        json={
            "taskId": "task-fastapi-001",
            "code": "def get_invoice_summary(u):\n    return ().__class__.__base__.__subclasses__()\n",
        },
    )
    assert escape.status_code == 200
    assert escape.json()["passedCount"] == 0
    assert "Blocked" in escape.json()["results"][0]["detail"]

    # task-python-002 sliding-window rate limiter evaluator
    rate_code = '''
def allow_request(buckets, user_id, now_sec, limit=5, window_sec=60):
    q = buckets.setdefault(user_id, [])
    cutoff = now_sec - window_sec
    while q and q[0] <= cutoff:
        q.pop(0)
    if len(q) >= limit:
        return False
    q.append(now_sec)
    return True
'''
    r2 = client.post("/api/v1/submissions/run", json={"taskId": "task-python-002", "code": rate_code})
    assert r2.status_code == 200
    assert r2.json()["passedCount"] == 5

    # task-sql-003 PII redaction evaluator
    pii_code = '''import re
def sanitize_transcript(text: str) -> str:
    if not text:
        return ""
    text = re.sub(r"\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}\\b", "[REDACTED-EMAIL]", text)
    text = re.sub(r"(?:\\+91[\\s-]?)?[6-9]\\d{9}\\b", "[REDACTED-PHONE]", text)
    text = re.sub(r"\\b(IIT|NIT|IIIT|BITS|VIT)\\b", "[REDACTED-INSTITUTION]", text)
    text = re.sub(r"\\b[A-Z][a-z]+(?:\\s+[A-Z][a-z]+){0,3}\\s+(?:College|University|Institute)(?:\\s+of\\s+[A-Za-z]+)?\\b", "[REDACTED-INSTITUTION]", text)
    return text
'''
    r3 = client.post("/api/v1/submissions/run", json={"taskId": "task-sql-003", "code": pii_code})
    assert r3.status_code == 200
    assert r3.json()["passedCount"] == 5


def test_task_creation_candidate_scoping_and_reset_rbac(tmp_path: Path):
    from app.auth import AuthUser
    from app import auth

    cfg = Settings(
        _env_file=None,
        sqlite_path=str(tmp_path / "rbac.db"),
        auth_required=True,
        supabase_url="https://synthetic.invalid",
        supabase_anon_key="synthetic",
    )
    app = create_app(cfg, LocalSqliteStore(cfg.sqlite_path))
    original = auth._verify_supabase_jwt
    roles = {
        "tok-cand": AuthUser("cand-uid-1", "c@example.com", "candidate", "Asha Nair", "COEP"),
        "tok-rec": AuthUser("rec-uid-1", "r@example.com", "recruiter"),
        "tok-rev": AuthUser("rev-uid-1", "v@example.com", "reviewer"),
    }
    try:
        auth._verify_supabase_jwt = lambda token, settings: roles[token]
        client = TestClient(app)
        cand_h = {"Authorization": "Bearer tok-cand"}
        rec_h = {"Authorization": "Bearer tok-rec"}
        rev_h = {"Authorization": "Bearer tok-rev"}

        # Candidate cannot list other candidates or audit log before publishing
        st = client.get("/api/v1/state", headers=cand_h)
        assert st.status_code == 200
        assert st.json()["candidates"] == []
        assert st.json()["auditLog"] == []

        # Recruiter can create a custom task; candidate cannot
        new_task = {
            "id": "task-custom-999",
            "role": "Backend Intern",
            "title": "Validate Webhook Signature",
            "summary": "Verify HMAC-SHA256 webhook signatures cleanly in constant time.",
            "starterCode": "def verify_sig(body, sig, secret):\n    return False\n",
        }
        assert client.post("/api/v1/tasks", headers=cand_h, json=new_task).status_code == 403
        created = client.post("/api/v1/tasks", headers=rec_h, json=new_task)
        assert created.status_code == 201
        assert client.get("/api/v1/tasks/task-custom-999").status_code == 200

        # Demo reset blocked for candidate and recruiter, allowed for reviewer in dev
        assert client.post("/api/v1/demo/reset", headers=cand_h).status_code == 403
        assert client.post("/api/v1/demo/reset", headers=rec_h).status_code == 403
        assert client.post("/api/v1/demo/reset", headers=rev_h).status_code == 200

        # Active candidate (with submission) cannot be promoted to recruiter even by reviewer
        sub_res = client.post("/api/v1/submissions/run", headers=cand_h, json={"code": FIXED_CODE})
        assert sub_res.status_code == 200
        assert client.post(
            "/api/v1/admin/users/role",
            headers=cand_h,
            json={"userId": "cand-uid-1", "role": "recruiter"},
        ).status_code == 403
        assert client.post(
            "/api/v1/admin/users/role",
            headers=rev_h,
            json={"userId": "cand-uid-1", "role": "recruiter"},
        ).status_code == 403
    finally:
        auth._verify_supabase_jwt = original


def test_relock_preserves_candidates_and_role_permissions(tmp_path: Path):
    from app.auth import AuthUser
    from app import auth
    cfg = Settings(_env_file=None, sqlite_path=str(tmp_path / "relock.db"), auth_required=True,
                   supabase_url="https://synthetic.invalid", supabase_anon_key="synthetic")
    app = create_app(cfg, LocalSqliteStore(cfg.sqlite_path))
    original = auth._verify_supabase_jwt
    try:
        auth._verify_supabase_jwt = lambda token, settings: AuthUser(token, None, token)
        client = TestClient(app)
        rec = {"Authorization": "Bearer recruiter"}
        rev = {"Authorization": "Bearer reviewer"}
        assert client.patch("/api/v1/reviewer/candidates/BC-103", headers=rec, json={"status": "flagged"}).status_code == 403
        assert client.patch("/api/v1/reviewer/candidates/BC-103", headers=rev, json={"status": "flagged"}).status_code == 200
        assert client.post("/api/v1/recruiter/lock-scores", headers=rec).status_code == 200
        revealed = client.post("/api/v1/recruiter/reveal", headers=rec, json={"reason":"test"}).json()
        assert revealed["identitiesRevealed"]
        assert client.post("/api/v1/recruiter/relock", headers=rev).status_code == 403
        relocked = client.post("/api/v1/recruiter/relock", headers=rec).json()
        assert relocked["scoresLocked"] and not relocked["identitiesRevealed"]
        assert len(relocked["candidates"]) == len(revealed["candidates"])
        assert all(c["identity"] is None for c in relocked["candidates"])
        assert next(c for c in relocked["candidates"] if c["id"] == "BC-103")["evidenceStatus"] == "flagged"
    finally:
        auth._verify_supabase_jwt = original


def test_proof_claims_expose_consistent_scores_and_derived_paste_flag(tmp_path: Path):
    client = make_client(tmp_path)
    response = client.post("/api/v1/submissions/run", json={"code": FIXED_CODE,
        "telemetryLogs": {"flaggedPastes": 0, "pasteEvents": [{"chars": 948, "flagged": True}]}})
    assert response.status_code == 200
    report = response.json()
    assert report["trustSignal"] == "flagged"
    assert report["candidateId"] == "BC-104"
    assert report["codingScore"] == 100
    result = client.post("/api/v1/viva/submit", json={"submissionId": report["submissionId"],
        "answers": {"vq-1": "KeyError with HTTPException 404 instead of 500", "vq-2": "Paid status filtered and zero average for refunded invoices"}})
    assert result.status_code == 200
    claims = result.json()["claims"]
    assert claims["codingScore"] == 100
    assert claims["defenseScore"] == round(result.json()["vivaScore"] * 100 / 30)
    assert claims["evidenceStatus"] == "flagged"
