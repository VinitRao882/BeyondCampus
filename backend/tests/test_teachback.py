from hashlib import sha256
from fastapi.testclient import TestClient
import pytest

from app import auth, teachback
from app.auth import AuthUser
from app.config import Settings
from app.main import create_app
from app.security import create_proof_token
from app.store import LocalSqliteStore

ID = "SUB-TEACHBACK"
CID = "BC-" + sha256(b"candidate-one").hexdigest()[:24].upper()
BASE = "/api/v1/teachback/submissions/" + ID
H = {"Authorization": "Bearer candidate-one"}
REVIEWER = {"Authorization": "Bearer reviewer"}
RECRUITER = {"Authorization": "Bearer recruiter"}
ANSWER = "The function checks the input before processing and handles empty lists."


@pytest.fixture
def setup(tmp_path, monkeypatch):
    cfg = Settings(_env_file=None, sqlite_path=str(tmp_path / "test.db"), auth_required=True,
                   supabase_url="https://example.invalid", supabase_anon_key="test", gemini_api_key="test",
                   teachback_enabled=True)
    store = LocalSqliteStore(cfg.sqlite_path)
    def fake_auth(token, _cfg):
        role = token if token in ("reviewer", "recruiter") else "candidate"
        return AuthUser(token, "fake@example.com", role, "Synthetic Person", "Synthetic College")
    monkeypatch.setattr(auth, "_verify_supabase_jwt", fake_auth)
    claims = {"sub": CID, "submissionId": ID, "taskId": "task-fastapi-001", "codingEngine": "vercel-sandbox",
              "vivaEngine": "gemini", "environment": "development", "rubricScore": 88,
              "evidenceStatus": "flagged", "defenseRating": "Strong defense"}
    report = {"submissionId": ID, "candidateId": CID, "taskId": claims["taskId"], "code": "def f(x): return x or []",
              "submittedAt": "2026-12-31", "passedCount": 4, "totalCount": 5, "engine": "vercel-sandbox", "results": [],
              "trustSignal": "flagged", "telemetryLogs": {}, "proofToken": create_proof_token(claims, cfg.proof_signing_secret)["token"],
              "vivaResult": {"engine": "gemini", "redactedAnswers": {}, "vivaScore": 24}}
    store.save_submission(report)
    def model(prompt, cfg, temperature=0.2, strict_model=False):
        if "Grade only" in prompt:
            return {"criteria": [{"status": "covered", "quote": "checks the input"}, {"status": "partial", "quote": "handles empty lists"}],
                    "reflection": {"en":"I understood the empty list handling.", "hi":"मैं खाली सूची समझ गया।"},
                    "nextQuestion": {"en":"I think an empty list must raise an error. Correct me.", "hi":"मुझे लगता है खाली सूची त्रुटि देती है। सुधारें।"}}
        return {"en": "Explain the input and empty list behavior.", "hi": "इनपुट और खाली सूची का व्यवहार समझाएँ।"}
    monkeypatch.setattr(teachback, "_call_gemini_json", model)
    return TestClient(create_app(cfg, store)), store, cfg, report


@pytest.mark.parametrize("scoped", [False, True])
def test_full_rounds_publication_and_credential(setup, scoped):
    client, store, cfg, report = setup
    query = "?roundId=task-fastapi-001" if scoped else ""
    published_api = "/api/v1/candidates/publish-live" + query
    assert client.get(BASE, headers=H).json() == {"session": None}
    assert client.post(BASE+"/start", headers=H).json()["session"]["version"] == 0
    assert client.post(BASE+"/start", headers=H).json()["session"]["version"] == 0
    assert client.get("/api/v1/teachback/published/"+CID, headers=REVIEWER).json() == {"evidence": None}
    # Publish first, then attach supplementary evidence before review.
    assert client.post(published_api, headers=H, json={"submissionId": ID}).status_code == 200
    for i in range(3):
        res = client.post(BASE+"/answer", headers=H, json={"version": i, "answer": ANSWER + " Synthetic Person fake@example.com"})
        assert res.status_code == 200, res.text
        state = res.json()["session"]
        assert state["version"] == i+1
        assert "Synthetic Person" not in str(state) and "fake@example.com" not in str(state)
        if i == 0:
            assert "empty list must raise" in state["rounds"][1]["question"]["en"]
            assert state["rounds"][0]["reflection"]["en"]
    assert state["complete"] and state["score"] == 74
    assert client.post(BASE+"/answer", headers=H, json={"version": 2, "answer": ANSWER}).status_code == 409
    verify = client.post("/api/v1/teachback/verify", json={"token": state["token"]}).json()
    assert verify["valid"] and verify["claims"]["baseDigest"] == teachback.digest(report["proofToken"])
    assert client.post("/api/v1/proof/verify", json={"token": state["token"]}).json()["valid"] is False
    assert client.post("/api/v1/teachback/verify", json={"token": state["token"]+"x"}).json()["valid"] is False
    assert store.get_submission(ID)["proofToken"] == report["proofToken"]
    r = client.post(published_api, headers=H, json={"submissionId": ID})
    assert r.status_code == 200, r.text
    assert r.json()["rubricScore"] == 88 and r.json()["evidenceStatus"] == "flagged"
    staff = client.get("/api/v1/state"+query, headers=RECRUITER).json()["candidates"]
    published = next(c for c in staff if c["reviewerDecision"].get("hasTeachback"))
    candidate_id = published["id"]
    assert candidate_id != CID
    assert "teachbackSubmissionId" not in published["reviewerDecision"]
    assert "assessmentSubmissionId" not in published["reviewerDecision"]
    reviewer_id = candidate_id if scoped else CID
    url = "/api/v1/teachback/published/"+candidate_id
    recruiter = client.get(url+query, headers=RECRUITER).json()["evidence"]
    assert recruiter["score"] == 74 and "quote" not in str(recruiter) and "answer" not in str(recruiter)
    reviewer = client.get("/api/v1/teachback/published/"+reviewer_id+query, headers=REVIEWER).json()["evidence"]
    assert reviewer["score"] == 74 and "checks the input" in str(reviewer)
    assert client.get(url+query, headers=H).status_code == 403
    review_url = "/api/v1/teachback/published/"+reviewer_id + "/review" + query
    decision = {"version": reviewer["version"],"roundIndex":0,"criterionIndex":0,"agree":False}
    assert client.patch(review_url, headers=RECRUITER, json=decision).status_code == 403
    saved = client.patch(review_url, headers=REVIEWER, json=decision)
    assert saved.status_code == 200 and saved.json()["review"] == {"0:0": False}
    assert client.patch(review_url, headers=REVIEWER, json=decision).status_code == 409
    assert client.post("/api/v1/teachback/verify", json={"token": state["token"]}).json()["valid"]
    cfg.teachback_enabled = False
    cfg.gemini_api_key = ""
    assert client.post("/api/v1/teachback/verify", json={"token": state["token"]}).json()["valid"]
    cfg.teachback_enabled = True
    assert client.patch("/api/v1/reviewer/candidates/"+reviewer_id+query, headers=REVIEWER, json={"status":"cleared","note":"Reviewed"}).status_code == 200
    assert client.get(url+query, headers=RECRUITER).json()["evidence"]["score"] == 74
    # Changes to the stored evidence invalidate the linked signature.
    state["rounds"][0]["answer"] = "changed"
    assert store.save_teachback(ID, 4, {**state,"version":5})
    assert not client.post("/api/v1/teachback/verify", json={"token": state["token"]}).json()["valid"]


def test_auth_stale_and_ai_failure(setup, monkeypatch):
    client, store, _, _ = setup
    assert client.get(BASE).status_code == 401
    assert client.post(BASE+"/start", headers=REVIEWER).status_code == 403
    assert client.post(BASE+"/start", headers={"Authorization":"Bearer candidate-two"}).status_code == 404
    assert client.post(BASE+"/answer", headers=H, json={"version":0,"answer":ANSWER}).status_code == 409
    client.post(BASE+"/start", headers=H)
    def unavailable(*args, **kwargs):
        raise RuntimeError("secret upstream detail")
    monkeypatch.setattr(teachback, "_call_gemini_json", unavailable)
    res = client.post(BASE+"/answer", headers=H, json={"version":0,"answer":ANSWER})
    assert res.status_code == 503 and "secret" not in res.text
    assert store.get_teachback(ID)["version"] == 0
    assert store.save_teachback(ID, -1, {"version":0}) is False
    assert store.save_teachback(ID, 1, {"version":2}) is False


def test_fabricated_evidence_and_feature_flag(setup, monkeypatch):
    client, store, cfg, _ = setup
    monkeypatch.setattr(teachback, "_call_gemini_json", lambda *a, **kw: {"criteria": [
        {"status":"covered","quote":"invented explanation"}, {"status":"partial","quote":"x"}]})
    marks = teachback.marks_from({"criteria": [{"status":"covered","quote":"invented explanation"},{"status":"partial","quote":"x"}]}, 0, ANSWER)
    assert [m["points"] for m in marks] == [0,0]
    cfg.teachback_enabled = False
    assert client.get(BASE, headers=H).status_code == 404


def test_redaction_and_quote_matching():
    from app.security import redact_pii
    clean = lambda text: redact_pii(text, ["Goa", "cat", "Synthetic Person"])
    assert clean("goals category Goa cat") == "goals category [REDACTED-IDENTITY] [REDACTED-IDENTITY]"
    code = "# Synthetic Person\ncat = 'Goa'\ngoals = category"
    redacted = teachback.redact_code(code, clean)
    assert "cat =" in redacted and "goals = category" in redacted and "Synthetic Person" not in redacted
    answer = "The function, checks  the input."
    assert teachback.match_quote(answer,"The function checks the input") == "The function, checks  the input"
    assert not teachback.match_quote("operator != value", "operator == value")


def test_predict_actual_remote_and_retry(setup, monkeypatch):
    client, store, cfg, _ = setup
    cfg.code_execution_provider = "vercel-sandbox"
    cfg.sandbox_runner_url = "https://example.invalid"
    cfg.sandbox_runner_token = "x" * 32
    client.post(BASE+"/start",headers=H)
    for i in range(2):
        assert client.post(BASE+"/answer",headers=H,json={"version":i,"answer":ANSWER}).status_code == 200
    state = store.get_teachback(ID)
    assert state["rounds"][2]["predictionCase"]["kind"] == "invoice"
    # Mock Gemini returns an unrelated empty-list question. The Apply prompt
    # must instead explain the same public case that the sandbox will execute.
    apply_question = state["rounds"][2]["question"]
    assert "public input shown below" in apply_question["en"]
    assert "सार्वजनिक इनपुट" in apply_question["hi"]
    assert "empty list must raise" not in apply_question["en"]
    assert client.post(BASE+"/answer",headers=H,json={"version":2,"answer":ANSWER}).status_code == 409
    prediction = {"version":2,"prediction":'{"value": 10}'}
    def unavailable(*args):
        raise teachback.EvaluatorUnavailable("unavailable")
    monkeypatch.setattr(teachback,"execute_remote",unavailable)
    assert client.post(BASE+"/predict",headers=H,json=prediction).status_code == 503
    assert store.get_teachback(ID)["version"] == 2
    calls = []
    def runner(code, stdin, cfg):
        calls.append((code,stdin))
        return 3,'[{"value": 10}]'
    monkeypatch.setattr(teachback,"execute_remote",runner)
    res = client.post(BASE+"/predict",headers=H,json=prediction)
    assert res.status_code == 200, res.text
    state=res.json()["session"]
    assert state["version"] == 3 and state["roundIndex"] == 2 and state["rounds"][2]["prediction"]["matches"]
    assert "teachback_user" in calls[0][1] and "def f(x)" in calls[0][0]
    assert client.post(BASE+"/predict",headers=H,json=prediction).status_code == 409
    done=client.post(BASE+"/answer",headers=H,json={"version":3,"answer":ANSWER,"pasteCount":2,"focusLine":1}).json()["session"]
    assert done["complete"] and done["version"] == 4 and done["rounds"][2]["pasteCount"] == 2
    assert client.post("/api/v1/teachback/verify",json={"token":done["token"]}).json()["valid"]


def test_prediction_json_numbers_match_without_boolean_coercion():
    assert teachback.prediction_match('{"value":48}', '{"value":48.0}', "invoice")
    assert teachback.prediction_match('{"value":[1.0,2e0]}', '{"value":[1,2]}', "invoice")
    assert not teachback.prediction_match('{"value":[1]}', '{"value":[true]}', "rate")
    assert not teachback.prediction_match('{"value":9007199254740992}', '{"value":9007199254740993}', "invoice")
    assert not teachback.prediction_match('{"value":NaN}', '{"value":NaN}', "invoice")
    assert not teachback.prediction_match('[' * 1200, '[]', "invoice")
    assert teachback.prediction_match('48\n', '48', "stdout")
    assert not teachback.prediction_match('48', '48.0', "stdout")
