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
        _env_file=None, allow_local_python_exec=True,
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
                "vq-2": "Filter status == paid and return 0.0; github.com/ravik99/, linkedin.com/in/ravik99, +1 415 555 0132, +14155550132; email test@example.com.",
            },
        },
    )
    assert viva.status_code == 200
    body = viva.json()
    assert "[REDACTED-INSTITUTION]" in body["redactedAnswers"]["vq-1"]
    assert "[REDACTED-EMAIL]" in body["redactedAnswers"]["vq-2"]
    assert body["redactedAnswers"]["vq-2"].count("[REDACTED-LINK]") == 2
    assert "[REDACTED-PHONE]" in body["redactedAnswers"]["vq-2"]
    assert "github.com" not in body["redactedAnswers"]["vq-2"]
    assert "linkedin.com" not in body["redactedAnswers"]["vq-2"]
    assert "ravik99/" not in body["redactedAnswers"]["vq-2"]
    assert "+1 415 555 0132" not in body["redactedAnswers"]["vq-2"]
    assert "+14155550132" not in body["redactedAnswers"]["vq-2"]
    assert "status == paid" in body["redactedAnswers"]["vq-2"]
    assert "0.0" in body["redactedAnswers"]["vq-2"]
    assert body["rubricScore"] >= 90

    verify_ok = client.post("/api/v1/proof/verify", json={"token": body["token"]})
    assert verify_ok.json()["valid"] is True

    parts = body["token"].split(".")
    verify_bad = client.post("/api/v1/proof/verify", json={"token": f"{parts[0]}.{parts[1]}x.{parts[2]}"})
    assert verify_bad.json()["valid"] is False

    published = client.post(
        "/api/v1/candidates/publish-live",
        json={"submissionId": assessment["submissionId"]},
    )
    assert published.status_code == 200
    transcript = " ".join(answer["a"] for answer in published.json()["vivaTranscript"])
    assert transcript.count("[REDACTED-LINK]") == 2
    assert "[REDACTED-PHONE]" in transcript
    assert "github.com" not in transcript and "linkedin.com" not in transcript
    assert "+1 415 555 0132" not in transcript
    assert "+14155550132" not in transcript
    assert "status == paid" in transcript and "0.0" in transcript
    assert client.post("/api/v1/proof/verify", json={"token": body["token"]}).json()["valid"] is True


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
        _env_file=None, allow_local_python_exec=True,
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
        _env_file=None, allow_local_python_exec=True,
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
    cfg = Settings(_env_file=None, allow_local_python_exec=True, sqlite_path=str(tmp_path / "owners.db"), auth_required=True,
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
        _env_file=None, allow_local_python_exec=True,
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
            "title": "Echo webhook payload",
            "summary": "Echo a synthetic webhook payload from stdin.",
            "starterCode": "print(input())\n",
            "hiddenCases": [{"stdin": "payload", "expectedOutput": "payload"}],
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
    cfg = Settings(_env_file=None, allow_local_python_exec=True, sqlite_path=str(tmp_path / "relock.db"), auth_required=True,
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


def test_remote_provider_required_and_no_fake_success(tmp_path):
    from unittest.mock import patch
    from app.remote_runner import EvaluatorUnavailable
    cfg = Settings(_env_file=None, sqlite_path=str(tmp_path/"remote.db"), judge0_base_url="https://judge.invalid")
    store = LocalSqliteStore(cfg.sqlite_path)
    client = TestClient(create_app(cfg, store))
    with patch("app.builtin_remote.execute_remote", side_effect=EvaluatorUnavailable("Judge0 unavailable")), \
         patch("app.evaluator.subprocess.run", side_effect=AssertionError("local fallback used")):
        failed = client.post("/api/v1/submissions/run", json={"code":FIXED_CODE})
        assert failed.status_code == 503
    # No Judge0 configured and local execution is disabled by default.
    client = TestClient(create_app(Settings(_env_file=None, sqlite_path=cfg.sqlite_path),store))
    assert client.post("/api/v1/submissions/run",json={"code":FIXED_CODE}).status_code == 503


def test_custom_task_private_cases_real_transport_and_viva_provenance(tmp_path):
    from unittest.mock import patch
    from app.remote_runner import EvaluatorUnavailable
    cfg = Settings(_env_file=None, sqlite_path=str(tmp_path/"custom.db"),
                   judge0_base_url="https://judge.invalid", gemini_api_key="synthetic")
    store = LocalSqliteStore(cfg.sqlite_path)
    client = TestClient(create_app(cfg, store))
    task = {"id":"task-double","title":"Double input","role":"Python Intern",
        "summary":"Read stdin and double an integer","starterCode":"print(int(input()) * 2)",
        "hiddenCases":[{"stdin":"3","expectedOutput":"6"},{"stdin":"4","expectedOutput":"8"}]}
    created = client.post("/api/v1/tasks", json=task)
    assert created.status_code == 201
    assert "hiddenCases" not in created.json()
    assert "hiddenCases" not in client.get("/api/v1/tasks/task-double").json()
    assert all("hiddenCases" not in t for t in client.get("/api/v1/tasks").json())
    with patch("app.remote_runner.execute_remote", side_effect=[(3,"6"),(3,"99")]) as runner:
        sub = client.post("/api/v1/submissions/run",json={"taskId":"task-double","code":task["starterCode"]})
        assert runner.call_count == 2
    assert sub.status_code == 200
    report = sub.json()
    assert report["passedCount"] == 1 and report["codingScore"] == 50 and report["engine"] == "judge0"
    sid = report["submissionId"]
    questions = [{"id":"vq-1","prompt":{"en":"Why double?","hi":"क्यों?"}},
                 {"id":"vq-2","prompt":{"en":"What about zero?","hi":"शून्य?"}}]
    with patch("app.main.generate_viva_questions_with_gemini",return_value=None):
        assert client.get("/api/v1/viva/questions",params={"submissionId":sid}).status_code == 503
    with patch("app.main.generate_viva_questions_with_gemini",return_value=questions) as generate:
        assert client.get("/api/v1/viva/questions",params={"submissionId":sid}).json()["engine"] == "gemini"
        assert client.get("/api/v1/viva/questions",params={"submissionId":sid}).json()["questions"] == questions
        assert generate.call_count == 1
    body = {"submissionId":sid, "answers":{"vq-1":"Multiply by two", "vq-2":"Zero stays zero"}}
    with patch("app.main.evaluate_viva_with_gemini",return_value=None):
        assert client.post("/api/v1/viva/submit",json=body).status_code == 503
        assert store.get_submission(sid).get("proofToken") is None
    with patch("app.main.evaluate_viva_with_gemini",return_value=(25,"Strong defense")) as grade:
        viva = client.post("/api/v1/viva/submit",json=body)
        assert grade.call_args.args[-1] == questions
    assert viva.status_code == 200
    claims = viva.json()["claims"]
    repeated = client.post("/api/v1/viva/submit",json={"submissionId":sid,"answers":{}})
    assert repeated.json()["token"] == viva.json()["token"]
    assert claims["rubricScore"] == 60 and claims["codingEngine"] == "judge0" and claims["vivaEngine"] == "gemini"
    assert client.post("/api/v1/proof/verify",json={"token":viva.json()["token"]}).json()["valid"]
    published = client.post("/api/v1/candidates/publish-live",json={"submissionId":sid})
    assert published.status_code == 200
    assert published.json()["vivaTranscript"][0]["q"] == "Why double?"


def test_production_guard_and_registered_identifier_redaction(tmp_path):
    from app.security import redact_pii
    import json
    cfg = Settings(_env_file=None, app_env="production", auth_required=True,
                   proof_signing_secret="a"*40, sqlite_path=str(tmp_path/"prod.db"))
    try:
        create_app(cfg, LocalSqliteStore(cfg.sqlite_path))
    except RuntimeError as exc:
        assert "Production requires" in str(exc)
    else:
        raise AssertionError("Production accepted missing provider configuration")
    result = redact_pii("Priya Sharma, +91 98765 43210, https://github.com/example", ["Priya Sharma"])
    assert "Priya Sharma" not in result and "98765" not in result and "github.com" not in result


def test_redact_pii_matches_formatted_international_phone_without_masking_technical_numbers():
    from app.security import redact_pii

    result = redact_pii(
        "Contact +1 415 555 0132, +14155550132, or +442079460958; use +44 (20) 7946-0958; x + 1, HTTP 404, "
        "version 1.2.3, 192.0.2.1, and 4155550132."
    )

    assert result.count("[REDACTED-PHONE]") == 4
    assert "+1 415 555 0132" not in result
    assert "+14155550132" not in result
    assert "+442079460958" not in result
    assert "+44 (20) 7946-0958" not in result
    assert "x + 1" in result
    assert "HTTP 404" in result
    assert "1.2.3" in result
    assert "192.0.2.1" in result
    assert "4155550132" in result


def test_redact_pii_only_matches_scheme_less_profile_urls_and_preserves_punctuation():
    from app.security import redact_pii

    result = redact_pii(
        "Profiles: github.com/ravik99/, www.linkedin.com/in/ravik99. "
        "Keep github.com/acme/repo, github.com, and github.com alone."
    )

    assert result.count("[REDACTED-LINK]") == 2
    assert result.startswith("Profiles: [REDACTED-LINK], [REDACTED-LINK].")
    assert "github.com/acme/repo" in result
    assert "github.com alone" in result


def test_builtin_judge0_does_not_trust_pass_flags(tmp_path):
    import json
    from unittest.mock import patch
    from app.evaluator import evaluate_submission
    cfg = Settings(_env_file=None, judge0_base_url="https://judge.invalid")
    forged = json.dumps([{"passed": True} for _ in range(5)])
    with patch("app.builtin_remote.execute_remote", return_value=(3,forged)):
        assert not any(r["passed"] for r in evaluate_submission(FIXED_CODE,settings=cfg))
    # Simulate gateway execution using trusted test fixture only; no untrusted code is run locally here.
    import subprocess, sys
    def fixture_runner(script, stdin, _cfg):
        proc = subprocess.run([sys.executable,"-c",script],input=stdin,text=True,capture_output=True,timeout=5)
        return (3 if proc.returncode==0 else 11,proc.stdout)
    with patch("app.builtin_remote.execute_remote", side_effect=fixture_runner):
        assert all(r["passed"] for r in evaluate_submission(FIXED_CODE,settings=cfg))


def test_role_provisioning_resolves_email_before_activity_check(tmp_path, monkeypatch):
    from app.auth import AuthUser
    from app import auth

    class FakeProvisioningStore(LocalSqliteStore):
        changed = []
        def resolve_user_id(self, identifier):
            users = {"candidate@example.test": "candidate-1", "new@example.test": "new-1", "reviewer@example.test": "reviewer-1"}
            if identifier not in users:
                raise KeyError(identifier)
            return users[identifier]
        def list_users(self):
            return [{"email": "new@example.test", "role": "candidate"}]
        def set_user_role(self, user_id, role):
            self.changed.append((user_id, role))
            return {"role": role}

    cfg = Settings(_env_file=None, sqlite_path=str(tmp_path / "provision.db"), allow_local_python_exec=True,
                   auth_required=True, supabase_url="https://synthetic.invalid", supabase_anon_key="synthetic")
    store = FakeProvisioningStore(cfg.sqlite_path)
    roles = {"candidate": AuthUser("candidate-1", "candidate@example.test", "candidate"),
             "reviewer": AuthUser("reviewer-1", "reviewer@example.test", "reviewer"),
             "recruiter": AuthUser("recruiter-1", "recruiter@example.test", "recruiter")}
    monkeypatch.setattr(auth, "_verify_supabase_jwt", lambda token, _: roles[token])
    client = TestClient(create_app(cfg, store))
    headers = lambda role: {"Authorization": "Bearer " + role}
    assert client.get("/api/v1/admin/users", headers=headers("candidate")).status_code == 403
    assert client.get("/api/v1/admin/users", headers=headers("recruiter")).status_code == 403
    assert client.get("/api/v1/admin/users", headers=headers("reviewer")).json() == store.list_users()
    assert client.post("/api/v1/submissions/run", headers=headers("candidate"), json={"code": FIXED_CODE}).status_code == 200
    for email in ["candidate@example.test", "reviewer@example.test"]:
        assert client.post("/api/v1/admin/users/role", headers=headers("reviewer"), json={"userId": email, "role": "recruiter"}).status_code == 403
    assert client.post("/api/v1/admin/users/role", headers=headers("reviewer"), json={"userId": "unknown@example.test", "role": "recruiter"}).status_code == 404
    assert client.post("/api/v1/admin/users/role", headers=headers("reviewer"), json={"userId": "new@example.test", "role": "recruiter"}).json() == {"role": "recruiter"}
    assert store.changed == [("new-1", "recruiter")]


def test_questions_and_proof_are_write_once(tmp_path):
    store = LocalSqliteStore(str(tmp_path / "write-once.db"))
    store.save_submission({"submissionId": "SUB-one", "submittedAt": "2026-12-29T00:00:00Z"})
    initial = {"engine": "gemini", "questions": [{"id": "vq-1"}]}
    assert store.save_questions("SUB-one", initial) == initial
    assert store.save_questions("SUB-one", {"engine": "other"}) == initial
    assert store.attach_proof_token("SUB-one", "first", {"vivaScore": 10})
    assert not store.attach_proof_token("SUB-one", "second", {"vivaScore": 30})
    assert store.get_submission("SUB-one")["proofToken"] == "first"


def test_judge0_http_transport_polls_and_disables_network(monkeypatch):
    import base64
    import httpx
    from app import remote_runner
    requests = []
    def handle(request):
        requests.append(request)
        if request.method == "POST":
            import json
            data = json.loads(request.content)
            assert data["enable_network"] is False
            assert data["cpu_time_limit"] == 2
            assert base64.b64decode(data["stdin"]).decode() == "2"
            assert request.headers["X-Auth-Token"] == "synthetic-token"
            return httpx.Response(201, json={"token": "job-1"})
        if len(requests) == 2:
            return httpx.Response(200, json={"status": {"id": 2}})
        return httpx.Response(200, json={"status": {"id": 3}, "stdout": base64.b64encode(b"4").decode()})
    real_client = httpx.Client
    monkeypatch.setattr(remote_runner.httpx, "Client", lambda **kw: real_client(transport=httpx.MockTransport(handle), **kw))
    monkeypatch.setattr(remote_runner.time, "sleep", lambda x: None)
    cfg = Settings(_env_file=None, judge0_base_url="https://judge.invalid", judge0_auth_token="synthetic-token")
    assert remote_runner.execute_remote("print(int(input())*2)", "2", cfg) == (3, "4")
    assert len(requests) == 3


def test_candidate_profile_stays_sealed_until_reveal_gate(tmp_path: Path):
    from app import auth
    from app.auth import AuthUser

    cfg = Settings(
        _env_file=None,
        sqlite_path=str(tmp_path / "profile.db"),
        auth_required=True,
        allow_local_python_exec=True,
        supabase_url="https://synthetic.invalid",
        supabase_anon_key="synthetic",
    )
    app = create_app(cfg, LocalSqliteStore(cfg.sqlite_path))
    orig = auth._verify_supabase_jwt
    users = {
        "cand": AuthUser("uid-cand-p1", "p1@example.test", "candidate"),
        "rec": AuthUser("uid-rec-p1", "r1@example.test", "recruiter"),
        "reviewer": AuthUser("uid-reviewer-p1", None, "reviewer"),
    }
    try:
        auth._verify_supabase_jwt = lambda tok, _cfg: users[tok]
        client = TestClient(app)
        hc = {"Authorization": "Bearer cand"}
        hr = {"Authorization": "Bearer rec"}

        saved = client.put(
            "/api/v1/candidate/profile",
            headers=hc,
            json={
                "fullName": "Priya Sharma",
                "college": "MCOE Pune",
                "degree": "B.E. Computer Engineering",
                "graduationYear": "2027",
                "cgpa": "9.1",
                "city": "Pune",
                "skills": ["Python", "FastAPI"],
                "portfolioUrl": "https://github.com/priya-dev",
            },
        )
        assert saved.status_code == 200
        assert client.get("/api/v1/candidate/profile", headers=hc).json()["cgpa"] == "9.1"
        assert client.get("/api/v1/candidate/profile", headers=hr).status_code == 403

        sub = client.post("/api/v1/submissions/run", headers=hc, json={"code": FIXED_CODE}).json()
        viva = client.post("/api/v1/viva/submit", headers=hc, json={"submissionId": sub["submissionId"], "answers": {"vq-1": "KeyError 404"}}).json()
        q = "?roundId=task-fastapi-001"
        pub = client.post("/api/v1/candidates/publish-live"+q, headers=hc, json={"submissionId": sub["submissionId"]})
        assert pub.status_code == 200 and pub.json()["identity"] is None

        assert client.patch("/api/v1/recruiter/cutoff"+q, headers={"Authorization": "Bearer reviewer"}, json={"cutoff": 40}).status_code == 200
        assert client.post("/api/v1/recruiter/lock-scores"+q, headers={"Authorization": "Bearer reviewer"}).status_code == 200
        row = client.get("/api/v1/state"+q, headers=hr).json()["candidates"][0]
        assert row["identity"] is None
        sent = client.post("/api/v1/recruiter/invitations"+q, headers=hr, json={"candidateId": row["id"]})
        assert sent.status_code == 200, sent.text
        invite = sent.json()["candidates"][0]["invitation"]
        accepted = client.post("/api/v1/candidate/invitations/"+invite["id"]+"/respond"+q, headers=hc, json={"decision": "accepted"})
        assert accepted.status_code == 200
        cand_row = client.get("/api/v1/state"+q, headers=hr).json()["candidates"][0]
        assert cand_row["identity"]["realName"] == "Priya Sharma"
        assert cand_row["identity"]["college"] == "MCOE Pune"
        assert cand_row["identity"]["cgpa"] == "9.1"
        assert cand_row["identity"]["skills"] == ["Python", "FastAPI"]
    finally:
        auth._verify_supabase_jwt = orig


def test_problem_twin_and_live_challenge_twist(tmp_path: Path):
    from app import auth
    from app.auth import AuthUser

    cfg = Settings(
        _env_file=None,
        sqlite_path=str(tmp_path / "ppt_features.db"),
        auth_required=True,
        allow_local_python_exec=True,
        supabase_url="https://synthetic.invalid",
        supabase_anon_key="synthetic",
    )
    app = create_app(cfg, LocalSqliteStore(cfg.sqlite_path))
    orig = auth._verify_supabase_jwt
    users = {
        "cand": AuthUser("uid-cand-ppt", "c@example.test", "candidate"),
        "rec": AuthUser("uid-rec-ppt", "r@example.test", "recruiter"),
    }
    try:
        auth._verify_supabase_jwt = lambda tok, _cfg: users[tok]
        client = TestClient(app)
        hc = {"Authorization": "Bearer cand"}
        hr = {"Authorization": "Bearer rec"}

        assert client.post(
            "/api/v1/tasks/problem-twin",
            headers=hc,
            json={"rawProblem": "AcmePay crash on negative invoices at https://internal.acmepay.dev"},
        ).status_code == 403

        twin = client.post(
            "/api/v1/tasks/problem-twin",
            headers=hr,
            json={
                "rawProblem": "AcmePay ledger at https://internal.acmepay.dev crashes when negative amounts arrive. Contact ops@acmepay.dev.",
                "companyTerms": ["AcmePay"],
                "targetRole": "Backend Engineer",
            },
        )
        assert twin.status_code == 200
        tbody = twin.json()
        assert "AcmePay" not in tbody["summary"]
        assert "ops@acmepay.dev" not in tbody["summary"]
        assert "internal.acmepay.dev" not in tbody["summary"]
        assert tbody["redactedCount"] >= 2
        assert len(tbody["hiddenCases"]) >= 1

        twist_meta = client.get("/api/v1/tasks/task-fastapi-001/twist")
        assert twist_meta.status_code == 200
        assert "discount" in twist_meta.json()["twistPrompt"]["en"].lower()

        assert client.post("/api/v1/submissions/twist", headers=hr, json={"code": FIXED_CODE}).status_code == 403

        twist_fail = client.post("/api/v1/submissions/twist", headers=hc, json={"code": FIXED_CODE})
        assert twist_fail.status_code == 200
        assert twist_fail.json()["passedCount"] == 1

        twist_code = '''from fastapi import HTTPException
USERS_DB = {}
def get_invoice_summary(user_id: str, discount_pct: float = 0.0):
    if discount_pct < 0 or discount_pct > 100:
        raise HTTPException(status_code=400, detail="Invalid discount")
    if user_id not in USERS_DB:
        raise HTTPException(status_code=404, detail="User not found")
    paid = [inv["amount"] * (1.0 - discount_pct / 100.0) for inv in USERS_DB[user_id] if inv["status"] == "paid"]
    total = sum(paid)
    avg = total / len(paid) if paid else 0.0
    return {"user_id": user_id, "paid_count": len(paid), "total_paid": round(total, 2), "average_invoice": round(avg, 2)}
'''
        twist_pass = client.post("/api/v1/submissions/twist", headers=hc, json={"code": twist_code})
        assert twist_pass.status_code == 200
        assert twist_pass.json()["passedCount"] == 3
        assert twist_pass.json()["totalCount"] == 3
    finally:
        auth._verify_supabase_jwt = orig


def test_recruiter_profile_attaches_company_details_to_tasks(tmp_path: Path):
    from app import auth
    from app.auth import AuthUser

    cfg = Settings(
        _env_file=None,
        sqlite_path=str(tmp_path / "rec_prof.db"),
        auth_required=True,
        allow_local_python_exec=True,
        supabase_url="https://synthetic.invalid",
        supabase_anon_key="synthetic",
    )
    app = create_app(cfg, LocalSqliteStore(cfg.sqlite_path))
    orig = auth._verify_supabase_jwt
    users = {
        "cand": AuthUser("uid-cand-rp1", "c@example.test", "candidate"),
        "rec": AuthUser("uid-rec-rp1", "r@example.test", "recruiter"),
    }
    try:
        auth._verify_supabase_jwt = lambda tok, _cfg: users[tok]
        client = TestClient(app)
        hc = {"Authorization": "Bearer cand"}
        hr = {"Authorization": "Bearer rec"}

        assert client.get("/api/v1/recruiter/profile", headers=hc).status_code == 403
        saved = client.put(
            "/api/v1/recruiter/profile",
            headers=hr,
            json={
                "fullName": "Neha Patil",
                "title": "VP Engineering",
                "organization": "Deccan Cloud Corp",
                "industry": "FinTech APIs",
                "city": "Pune",
                "companySize": "50–200",
                "website": "https://deccancloud.example.dev",
                "aboutCompany": "Building UPI settlement microservices.",
                "focusSkills": ["Python", "FastAPI", "SQL"],
            },
        )
        assert saved.status_code == 200
        assert saved.json()["organization"] == "Deccan Cloud Corp"
        assert client.get("/api/v1/recruiter/profile", headers=hr).json()["industry"] == "FinTech APIs"

        created = client.post(
            "/api/v1/tasks",
            headers=hr,
            json={
                "id": "task-deccan-001",
                "role": "Backend Intern",
                "title": "Settlement Filter",
                "durationMinutes": 25,
                "stack": ["Python", "FastAPI"],
                "summary": "Sum valid settled transactions cleanly.",
                "starterCode": "print(input())\n",
                "hiddenCases": [{"stdin": "10\n", "expectedOutput": "10"}],
            },
        )
        assert created.status_code == 201
        info = created.json()["recruiterInfo"]
        assert info["companyName"] == "Deccan Cloud Corp"
        assert info["recruiterName"] == "Neha Patil"
        assert "recruiterUserId" not in info
        assert "hiddenCases" not in created.json()

        # Updating company name propagates to candidate-visible task list
        client.put(
            "/api/v1/recruiter/profile",
            headers=hr,
            json={"fullName": "Neha Patil", "organization": "Deccan FinTech Labs", "city": "Pune"},
        )
        public_tasks = client.get("/api/v1/tasks").json()
        deccan = next(t for t in public_tasks if t["id"] == "task-deccan-001")
        assert deccan["recruiterInfo"]["companyName"] == "Deccan FinTech Labs"
        assert "recruiterUserId" not in deccan["recruiterInfo"]
    finally:
        auth._verify_supabase_jwt = orig





def test_cutoff_cannot_change_after_score_lock(tmp_path: Path):
    client = make_client(tmp_path)
    changed = client.patch('/api/v1/recruiter/cutoff', json={'cutoff': 95})
    assert changed.status_code == 200
    assert changed.json()['shortlistCutoff'] == 95
    assert not any(c['shortlisted'] for c in changed.json()['candidates'])
    assert client.post('/api/v1/recruiter/lock-scores').status_code == 200
    assert client.patch('/api/v1/recruiter/cutoff', json={'cutoff': 40}).status_code == 409
    assert client.get('/api/v1/state').json()['shortlistCutoff'] == 95


def test_scoped_round_publication_survives_legacy_lock_and_preserves_anonymity(tmp_path, monkeypatch):
    from app import auth
    from app.auth import AuthUser
    cfg = Settings(_env_file=None, allow_local_python_exec=True, sqlite_path=str(tmp_path / "rounds.db"),
                   auth_required=True, supabase_url="https://synthetic.invalid", supabase_anon_key="synthetic")
    store = LocalSqliteStore(cfg.sqlite_path)
    users = {role: AuthUser(role, None, role, "Synthetic Name" if role == "candidate" else None)
             for role in ("candidate", "reviewer", "recruiter")}
    users["other"] = AuthUser("other", None, "candidate")
    monkeypatch.setattr(auth, "_verify_supabase_jwt", lambda token, settings: users[token])
    client = TestClient(create_app(cfg, store))
    def h(role): return {"Authorization": "Bearer " + role}
    task = "task-fastapi-001"
    q = "?roundId=" + task
    store.lock_scores()
    store.reveal_identities("historical")
    legacy = store.get_reveal_state()
    legacy_candidates = store.list_candidates()
    response = client.post("/api/v1/submissions/run", headers=h("candidate"), json={"code":FIXED_CODE,"taskId":task})
    assert response.status_code == 200
    sub = response.json()["submissionId"]
    assert client.post("/api/v1/viva/submit", headers=h("candidate"), json={"submissionId":sub,"answers":{}}).status_code == 200
    assert client.post("/api/v1/candidates/publish-live?roundId=wrong-task", headers=h("candidate"), json={"submissionId":sub}).status_code == 409
    assert client.post("/api/v1/candidates/publish-live"+q, headers=h("other"), json={"submissionId":sub}).status_code == 404
    result = client.post("/api/v1/candidates/publish-live"+q, headers=h("candidate"), json={"submissionId":sub})
    assert result.status_code == 200, result.text
    own = result.json()["id"]
    assert result.json()["identity"] is None
    assert client.get("/api/v1/state"+q, headers=h("candidate")).json()["candidates"][0]["id"] == own
    assert client.get("/api/v1/state"+q, headers=h("other")).json()["candidates"] == []
    staff = client.get("/api/v1/state"+q, headers=h("recruiter")).json()
    assert not staff["scoresLocked"] and staff["candidates"][0]["identity"] is None
    opaque_id = staff["candidates"][0]["id"]
    assert opaque_id != own
    assert client.post("/api/v1/recruiter/reveal"+q, headers=h("recruiter"), json={"reason":"test"}).status_code == 409
    assert client.patch("/api/v1/reviewer/candidates/"+opaque_id+q, headers=h("recruiter"), json={"status":"cleared","note":"test"}).status_code == 403
    assert client.patch("/api/v1/reviewer/candidates/"+opaque_id+q, headers=h("reviewer"), json={"status":"cleared","note":"test"}).status_code == 200
    assert client.post("/api/v1/candidates/publish-live"+q, headers=h("candidate"), json={"submissionId":sub}).status_code == 409
    assert client.patch("/api/v1/recruiter/cutoff"+q, headers=h("reviewer"), json={"cutoff":40}).status_code == 200
    assert client.post("/api/v1/recruiter/lock-scores"+q, headers=h("reviewer")).status_code == 200
    assert client.post("/api/v1/recruiter/reveal"+q, headers=h("recruiter"), json={"reason":"test"}).status_code == 409
    sent = client.post("/api/v1/recruiter/invitations"+q, headers=h("recruiter"), json={"candidateId":opaque_id})
    assert sent.status_code == 200
    invite = sent.json()["candidates"][0]["invitation"]
    assert client.post("/api/v1/candidate/invitations/"+invite["id"]+"/respond"+q, headers=h("candidate"), json={"decision":"accepted"}).status_code == 200
    revealed = client.post("/api/v1/recruiter/reveal"+q, headers=h("recruiter"), json={"reason":"test"})
    assert revealed.json()["candidates"][0]["identity"]["realName"] == "Synthetic Name"
    assert client.get("/api/v1/state"+q, headers=h("reviewer")).json()["candidates"][0]["identity"] is None
    assert client.get("/api/v1/state"+q, headers=h("candidate")).json()["candidates"][0]["identity"] is None
    relocked = client.post("/api/v1/recruiter/relock"+q, headers=h("recruiter")).json()
    assert relocked["scoresLocked"] and relocked["candidates"][0]["identity"] is None
    other_task = next(t["id"] for t in store.list_tasks() if t["id"] != task)
    assert not client.get("/api/v1/state?roundId="+other_task, headers=h("candidate")).json()["scoresLocked"]
    assert store.get_reveal_state() == legacy
    assert store.list_candidates() == legacy_candidates


def test_task_round_access_and_atomic_lock(tmp_path):
    from app import rounds
    from app.auth import AuthUser
    from fastapi import HTTPException
    from concurrent.futures import ThreadPoolExecutor
    import pytest
    store = LocalSqliteStore(str(tmp_path / "atomic.db"))
    task = dict(TASK_BRIEF, id="owned-task", recruiterInfo={"companyName":"Synthetic","recruiterUserId":"owner"})
    store.create_task(task)
    owner = AuthUser("owner", None, "recruiter")
    outsider = AuthUser("outsider", None, "recruiter")
    assert rounds.require_round(store, "owned-task", owner)
    with pytest.raises(HTTPException) as err:
        rounds.require_round(store, "owned-task", outsider)
    assert err.value.status_code == 404
    c = {"id":"BC-1", "label":"Candidate", "identity":{"realName":"Test"}, "rubricScore":90,
         "evidenceStatus":"verified", "reviewerDecision":{}}
    rounds.publish(store, "owned-task", c, "synthetic")
    def try_cutoff():
        try: rounds.mutate_round(store,"owned-task",lambda s: rounds.cutoff(s,95))
        except HTTPException: pass
    with ThreadPoolExecutor(max_workers=2) as pool:
        futures = [pool.submit(try_cutoff), pool.submit(rounds.mutate_round,store,"owned-task",rounds.lock)]
        for f in futures: f.result()
    _, state = rounds.read_round(store,"owned-task")
    assert state["scoresLocked"]
    assert state["entries"]["BC-1"]["shortlisted"] == (state["shortlistCutoff"] <= 90)
    with pytest.raises(HTTPException):
        rounds.mutate_round(store,"owned-task",lambda s: rounds.cutoff(s,40))
