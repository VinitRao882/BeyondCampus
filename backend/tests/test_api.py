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
