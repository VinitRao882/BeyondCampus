"""Regression coverage for the submission failure and Live Twist hotfix."""
import json
import subprocess
import sys
from unittest.mock import Mock

import httpx
import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.evaluator import evaluate_twist
from app.main import create_app
from app.remote_runner import EvaluatorUnavailable
from app.store import LocalSqliteStore, SupabaseStore
from app import twist_remote


INVOICE = """
from fastapi import HTTPException
USERS_DB = {}
def get_invoice_summary(user_id, discount_pct=0.0):
    if not 0 <= discount_pct <= 100:
        raise HTTPException(400, "Invalid discount")
    if user_id not in USERS_DB:
        raise HTTPException(404, "Not found")
    paid = [r["amount"] for r in USERS_DB[user_id] if r["status"] == "paid"]
    total = sum(paid) * (1 - discount_pct / 100)
    return {"user_id": user_id, "paid_count": len(paid), "total_paid": round(total, 2),
            "average_invoice": round(total / len(paid), 2) if paid else 0.0}
"""
RATE = """
def allow_request(buckets, user_id, now_sec, limit=5, window_sec=60, cost=1):
    q = buckets.setdefault(user_id, [])
    q[:] = [t for t in q if t > now_sec - window_sec]
    if len(q) + cost > limit:
        return False
    q.extend([now_sec] * cost)
    return True
"""
REDACTION = """
import re
def sanitize_transcript(text, extra_terms=None):
    text = re.sub(r"[\\w.-]+@[\\w.-]+\\.edu", "[REDACTED-EMAIL]", text)
    for term in extra_terms or []:
        text = text.replace(term, "[REDACTED-TERM]")
    return text
"""


def remote_config():
    return Settings(_env_file=None, app_env="production", code_execution_provider="vercel-sandbox",
                    sandbox_runner_url="https://runner.invalid/api/execute",
                    sandbox_runner_token="x" * 64, allow_local_python_exec=False)


@pytest.mark.parametrize("task,code,n", [
    ("task-fastapi-001", INVOICE, 3),
    ("task-python-002", RATE, 2),
    ("task-sql-003", REDACTION, 2),
])
def test_production_twist_calls_remote_and_grades_trusted_fixture(monkeypatch, task, code, n):
    # Transport fixture executes ONLY the checked-in trusted test solutions.
    # No candidate code or production network is used by this test.
    def fixture_runner(script, stdin, cfg):
        assert cfg.remote_engine == "vercel-sandbox"
        assert not cfg.allow_local_python_exec
        data = json.loads(stdin)
        assert set(data) == {"kind", "cases"}
        result = subprocess.run([sys.executable, "-c", script], input=stdin, text=True,
                                capture_output=True, timeout=8)
        assert result.returncode == 0, result.stderr
        return 3, result.stdout
    remote = Mock(side_effect=fixture_runner)
    monkeypatch.setattr(twist_remote, "execute_remote", remote)
    results = evaluate_twist(code, task, remote_config())
    assert len(results) == n
    assert all(r["passed"] for r in results)
    remote.assert_called_once()


def test_remote_twist_ignores_reported_pass_flags_and_fails_closed(monkeypatch):
    remote = Mock(return_value=(3, json.dumps([{"passed": True}] * 3)))
    monkeypatch.setattr(twist_remote, "execute_remote", remote)
    assert not any(r["passed"] for r in evaluate_twist(INVOICE, "task-fastapi-001", remote_config()))
    remote.side_effect = EvaluatorUnavailable("Runner unavailable")
    with pytest.raises(EvaluatorUnavailable):
        evaluate_twist(INVOICE, "task-fastapi-001", remote_config())
    cfg = remote_config()
    cfg.sandbox_runner_token = ""
    with pytest.raises(EvaluatorUnavailable):
        evaluate_twist(INVOICE, "task-fastapi-001", cfg)


def test_custom_twist_accepts_stdin_in_remote_sandbox(monkeypatch):
    monkeypatch.setattr("app.remote_runner.execute_remote", lambda code, stdin, cfg: (3, "42"))
    results = evaluate_twist("print(int(input())*2)", "task-custom", remote_config(),
                             [{"stdin": "21", "expectedOutput": "42"}])
    assert results[0]["passed"]


def _report():
    return {"submissionId": "SUB-test", "taskId": "task-fastapi-001", "candidateId": "BC-test",
            "passedCount": 5, "totalCount": 5, "results": [], "trustSignal": "verified",
            "engine": "vercel-sandbox"}


def test_supabase_write_retries_same_id_after_read_error(monkeypatch):
    store = SupabaseStore.__new__(SupabaseStore)
    store.client = Mock()
    table = store.client.table.return_value
    table.upsert.return_value.execute.side_effect = [httpx.ReadError("Transient failure"), None]
    monkeypatch.setattr("app.store.time.sleep", lambda _: None)
    store.save_submission(_report())
    assert table.upsert.call_count == 2
    first, second = [call.args[0] for call in table.upsert.call_args_list]
    assert first == second
    assert first["id"] == "SUB-test"


def test_supabase_retry_is_bounded_and_permanent_error_not_retried(monkeypatch):
    store = SupabaseStore.__new__(SupabaseStore)
    store.client = Mock()
    table = store.client.table.return_value
    monkeypatch.setattr("app.store.time.sleep", lambda _: None)
    table.upsert.return_value.execute.side_effect = httpx.ReadError("Transient failure")
    with pytest.raises(httpx.ReadError):
        store.save_submission(_report())
    assert table.upsert.call_count == 3
    table.reset_mock()
    table.upsert.return_value.execute.side_effect = ValueError("Invalid payload")
    with pytest.raises(ValueError):
        store.save_submission(_report())
    assert table.upsert.call_count == 1


def test_failed_persistence_returns_retryable_json_with_cors(tmp_path, monkeypatch):
    cfg = Settings(_env_file=None, sqlite_path=str(tmp_path/"test.db"),
                   allow_local_python_exec=True, cors_origins="https://frontend.example")
    store = LocalSqliteStore(cfg.sqlite_path)
    monkeypatch.setattr(store, "save_submission", Mock(side_effect=httpx.ReadError("sensitive connection detail")))
    monkeypatch.setattr("app.main.evaluate_submission", Mock(return_value=[
        {"id": "t1", "name": "Test", "passed": True, "detail": "Passed"}]))
    client = TestClient(create_app(cfg, store))
    result = client.post("/api/v1/submissions/run", json={"code": INVOICE},
                         headers={"Origin": "https://frontend.example"})
    assert result.status_code == 503
    assert result.headers["access-control-allow-origin"] == "https://frontend.example"
    assert result.headers["retry-after"] == "2"
    assert "retry" in result.json()["detail"].lower()
    assert "sensitive" not in result.text
    assert "submissionId" not in result.json()


def test_twist_endpoint_reports_actual_remote_engine(tmp_path, monkeypatch):
    cfg = remote_config()
    # Use the actual production guard and synthetic auth, with no network calls.
    cfg.supabase_url = "https://synthetic.invalid"
    cfg.supabase_secret_key = "synthetic"
    cfg.auth_required = True
    cfg.proof_signing_secret = "a" * 40
    cfg.gemini_api_key = "synthetic"
    cfg.sqlite_path = str(tmp_path / "twist.db")
    from app.auth import AuthUser
    from app import auth
    monkeypatch.setattr(auth, "_verify_supabase_jwt",
                        lambda *a, **kw: AuthUser(id="candidate-1", role="candidate", email="test@example.test"))
    monkeypatch.setattr("app.main.evaluate_twist", Mock(return_value=[
        {"id": "tw1", "name": "Test", "passed": True, "detail": "Passed"}]))
    client = TestClient(create_app(cfg, LocalSqliteStore(cfg.sqlite_path)))
    response = client.post("/api/v1/submissions/twist", json={"code": INVOICE},
                           headers={"Authorization": "Bearer synthetic"})
    assert response.status_code == 200, response.text
    assert response.json()["engine"] == "vercel-sandbox"
