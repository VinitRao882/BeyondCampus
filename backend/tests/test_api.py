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


def test_judge0_async_polling_and_gemini_model_discovery(monkeypatch):
    import base64
    import json
    from app import ai_viva, evaluator

    monkeypatch.setattr(evaluator.time, "sleep", lambda _: None)
    monkeypatch.setattr(ai_viva, "_CACHED_WORKING_MODEL", None)

    expected_results = [{"id": "t1", "name": "Test 1", "passed": True, "detail": "ok"}]
    encoded_out = base64.b64encode(json.dumps(expected_results).encode("utf-8")).decode("ascii")

    class FakeResp:
        def __init__(self, status_code: int, payload: dict):
            self.status_code = status_code
            self._payload = payload
            self.text = json.dumps(payload)

        def json(self):
            return self._payload

        def raise_for_status(self):
            if self.status_code >= 400:
                raise RuntimeError(f"HTTP {self.status_code}")

    j0_calls = {"poll": 0}

    class FakeJudge0Client:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            pass

        def post(self, url, headers=None, json=None):
            return FakeResp(201, {"token": "tok-123"})

        def get(self, url, headers=None):
            j0_calls["poll"] += 1
            if j0_calls["poll"] == 1:
                return FakeResp(200, {"status": {"id": 2}})
            return FakeResp(200, {"status": {"id": 3}, "stdout": encoded_out})

    monkeypatch.setattr(evaluator.httpx, "Client", FakeJudge0Client)
    j0_cfg = Settings(_env_file=None, judge0_base_url="https://ce.judge0.com")
    j0_out = evaluator.evaluate_submission(FIXED_CODE, "task-fastapi-001", settings=j0_cfg)
    assert j0_out == expected_results
    assert j0_calls["poll"] == 2

    class FakeGeminiClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            pass

        def post(self, url, headers=None, json=None):
            if "missing-model" in url:
                return FakeResp(404, {"error": "not found"})
            return FakeResp(
                200,
                {
                    "candidates": [
                        {
                            "content": {
                                "parts": [
                                    {
                                        "text": '{"vivaScore": 27, "defenseRating": "Strong defense"}'
                                    }
                                ]
                            }
                        }
                    ]
                },
            )

        def get(self, url, headers=None):
            return FakeResp(
                200,
                {
                    "models": [
                        {
                            "name": "models/gemini-2.5-flash",
                            "supportedGenerationMethods": ["generateContent"],
                        }
                    ]
                },
            )

    monkeypatch.setattr(ai_viva.httpx, "Client", FakeGeminiClient)
    ai_cfg = Settings(_env_file=None, gemini_api_key="synthetic-key", gemini_model="missing-model")
    graded = ai_viva.evaluate_viva_with_gemini(FIXED_CODE, {"vq-1": "Raises HTTPException 404"}, ai_cfg)
    assert graded == (27, "Strong defense")
    assert ai_viva._CACHED_WORKING_MODEL == "gemini-2.5-flash"


def test_candidate_cannot_view_other_candidates_data(tmp_path: Path):
    from app.auth import AuthUser
    from app import auth

    cfg = Settings(
        _env_file=None,
        sqlite_path=str(tmp_path / "isolation.db"),
        auth_required=True,
        supabase_url="https://synthetic.invalid",
        supabase_anon_key="synthetic",
    )
    app = create_app(cfg, LocalSqliteStore(cfg.sqlite_path))
    original = auth._verify_supabase_jwt
    roles = {
        "cand-a": AuthUser("uid-cand-a", "a@example.com", "candidate", "Alice", "College A"),
        "cand-b": AuthUser("uid-cand-b", "b@example.com", "candidate", "Bob", "College B"),
        "rec-1": AuthUser("uid-rec-1", "r@example.com", "recruiter"),
    }
    try:
        auth._verify_supabase_jwt = lambda token, settings: roles[token]
        client = TestClient(app)
        h_a = {"Authorization": "Bearer cand-a"}
        h_b = {"Authorization": "Bearer cand-b"}
        h_r = {"Authorization": "Bearer rec-1"}

        # Candidate A submits, completes viva, and publishes to blind queue
        run_a = client.post("/api/v1/submissions/run", headers=h_a, json={"code": FIXED_CODE}).json()
        sub_a = run_a["submissionId"]
        assert client.post("/api/v1/viva/submit", headers=h_a, json={"submissionId": sub_a, "answers": {"vq-1": "HTTPException 404"}}).status_code == 200
        pub_a = client.post("/api/v1/candidates/publish-live", headers=h_a, json={"submissionId": sub_a})
        assert pub_a.status_code == 200
        cid_a = pub_a.json()["id"]

        # Candidate B cannot list candidates, read Candidate A in /state, or query Candidate A's viva questions
        assert client.get("/api/v1/candidates", headers=h_b).status_code == 403
        assert client.get(f"/api/v1/viva/questions?submissionId={sub_a}", headers=h_b).status_code == 404
        state_b = client.get("/api/v1/state", headers=h_b)
        assert state_b.status_code == 200
        assert state_b.json()["candidates"] == []
        assert state_b.json()["auditLog"] == []

        # Recruiter can see Candidate A's blind record (with identity sealed)
        rec_cands = client.get("/api/v1/candidates", headers=h_r).json()
        assert any(c["id"] == cid_a and c["identity"] is None for c in rec_cands)
    finally:
        auth._verify_supabase_jwt = original


def test_custom_task_evaluator_runs_safely_and_unknown_task_returns_400(tmp_path: Path):
    client = make_client(tmp_path)

    # Unknown task ID still returns 400
    unknown = client.post("/api/v1/submissions/run", json={"taskId": "task-does-not-exist", "code": "x = 1"})
    assert unknown.status_code == 400

    # Custom created task evaluates cleanly (starter < 5, updated = 5/5)
    created = client.post(
        "/api/v1/tasks",
        json={
            "id": "task-lru-test",
            "role": "Backend Intern",
            "title": "Implement Bounded Cache",
            "summary": "Implement a helper that trims keys above max_items.",
            "starterCode": "def trim_cache(items, max_items=3):\n    pass\n",
        },
    )
    assert created.status_code == 201

    stub_run = client.post(
        "/api/v1/submissions/run",
        json={"taskId": "task-lru-test", "code": "def trim_cache(items, max_items=3):\n    pass\n"},
    )
    assert stub_run.status_code == 200
    assert stub_run.json()["passedCount"] < 5

    solved_run = client.post(
        "/api/v1/submissions/run",
        json={
            "taskId": "task-lru-test",
            "code": "def trim_cache(items, max_items=3):\n    return list(items)[-max_items:]\n",
        },
    )
    assert solved_run.status_code == 200
    assert solved_run.json()["passedCount"] == 5

