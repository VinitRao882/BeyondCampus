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
    def model(prompt, cfg, temperature=0.2):
        if "Grade only" in prompt:
            return {"criteria": [{"status": "covered", "quote": "checks the input"}, {"status": "partial", "quote": "handles empty lists"}]}
        return {"en": "Explain the input and empty list behavior.", "hi": "इनपुट और खाली सूची का व्यवहार समझाएँ।"}
    monkeypatch.setattr(teachback, "_call_gemini_json", model)
    return TestClient(create_app(cfg, store)), store, cfg, report


def test_full_rounds_publication_and_credential(setup):
    client, store, cfg, report = setup
    assert client.get(BASE, headers=H).json() == {"session": None}
    assert client.post(BASE+"/start", headers=H).json()["session"]["version"] == 0
    assert client.post(BASE+"/start", headers=H).json()["session"]["version"] == 0
    assert client.get("/api/v1/teachback/published/"+CID, headers=REVIEWER).json() == {"evidence": None}
    for i in range(3):
        res = client.post(BASE+"/answer", headers=H, json={"version": i, "answer": ANSWER + " Synthetic Person fake@example.com"})
        assert res.status_code == 200, res.text
        state = res.json()["session"]
        assert state["version"] == i+1
        assert "Synthetic Person" not in str(state) and "fake@example.com" not in str(state)
        if i == 0:
            assert "passing one example" in state["rounds"][1]["question"]["en"]
    assert state["complete"] and state["score"] == 74
    assert client.post(BASE+"/answer", headers=H, json={"version": 2, "answer": ANSWER}).status_code == 409
    verify = client.post("/api/v1/teachback/verify", json={"token": state["token"]}).json()
    assert verify["valid"] and verify["claims"]["baseDigest"] == teachback.digest(report["proofToken"])
    assert client.post("/api/v1/proof/verify", json={"token": state["token"]}).json()["valid"] is False
    assert client.post("/api/v1/teachback/verify", json={"token": state["token"]+"x"}).json()["valid"] is False
    assert store.get_submission(ID)["proofToken"] == report["proofToken"]
    r = client.post("/api/v1/candidates/publish-live", headers=H, json={"submissionId": ID})
    assert r.status_code == 200, r.text
    assert r.json()["rubricScore"] == 88 and r.json()["evidenceStatus"] == "flagged"
    url = "/api/v1/teachback/published/"+CID
    recruiter = client.get(url, headers=RECRUITER).json()["evidence"]
    assert recruiter["score"] == 74 and "quote" not in str(recruiter) and "answer" not in str(recruiter)
    reviewer = client.get(url, headers=REVIEWER).json()["evidence"]
    assert reviewer["score"] == 74 and "checks the input" in str(reviewer)
    assert client.get(url, headers=H).status_code == 403
    assert client.patch("/api/v1/reviewer/candidates/"+CID, headers=REVIEWER, json={"status":"cleared","note":"Reviewed"}).status_code == 200
    assert client.get(url, headers=RECRUITER).json()["evidence"]["score"] == 74
    # Changes to the stored evidence invalidate the linked signature.
    state["rounds"][0]["answer"] = "changed"
    assert store.save_teachback(ID, 3, state)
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
    marks = teachback.grade_answer(0, {"en":"Explain"}, ANSWER, {}, cfg)
    assert [m["points"] for m in marks] == [0,0]
    cfg.teachback_enabled = False
    assert client.get(BASE, headers=H).status_code == 404
