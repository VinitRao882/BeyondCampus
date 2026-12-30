import httpx
import pytest
from app.config import Settings
from app import remote_runner
from app.remote_runner import EvaluatorUnavailable

def config():
    return Settings(_env_file=None, code_execution_provider="vercel-sandbox",
        sandbox_runner_url="https://runner.invalid/api/execute", sandbox_runner_token="x"*64)

def test_sandbox_transport_and_server_held_expected_output(monkeypatch):
    real_client = httpx.Client
    def handler(request):
        assert request.headers.get("x-runner-token") == "x"*64
        assert request.url.path == "/api/execute"
        return httpx.Response(200, json={"status":3,"stdout":"42\n"})
    monkeypatch.setattr(remote_runner.httpx, "Client", lambda **kw: real_client(transport=httpx.MockTransport(handler), **kw))
    cases = [{"stdin":"21","expectedOutput":"42"}, {"stdin":"21","expectedOutput":"43"}]
    result = remote_runner.grade_stdout("print(42)", cases, config())
    assert [t["passed"] for t in result] == [True, False]

@pytest.mark.parametrize("status,body", [(503,{}),(200,{"status":3,"stdout":123}),(200,{"status":13,"stdout":"42"})])
def test_sandbox_fails_closed(monkeypatch,status,body):
    real_client = httpx.Client
    monkeypatch.setattr(remote_runner.httpx,"Client",lambda **kw:real_client(transport=httpx.MockTransport(lambda _:httpx.Response(status,json=body)),**kw))
    with pytest.raises(EvaluatorUnavailable):
        remote_runner.execute_remote("print(42)","",config())

def test_sandbox_requires_secure_configuration():
    cfg=config()
    assert cfg.remote_configured
    cfg.sandbox_runner_token=""
    assert not cfg.remote_configured
    with pytest.raises(EvaluatorUnavailable):
        remote_runner.execute_remote("print(42)","",cfg)
