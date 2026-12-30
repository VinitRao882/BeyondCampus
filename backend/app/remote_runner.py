"""Isolated execution transports. The API process never executes candidate Python."""
import base64
import time
import httpx
from .config import Settings

class EvaluatorUnavailable(RuntimeError):
    pass

def _encode(value):
    return base64.b64encode(value.encode()).decode()

def _decode(value):
    return base64.b64decode(value or "").decode("utf-8", errors="replace")

def _execute_sandbox(code: str, stdin: str, cfg: Settings) -> tuple[int, str]:
    if not cfg.remote_configured:
        raise EvaluatorUnavailable("Isolated sandbox is not configured")
    try:
        with httpx.Client(timeout=cfg.sandbox_runner_timeout_seconds, follow_redirects=False) as client:
            response = client.post(cfg.sandbox_runner_url, headers={"X-Runner-Token": cfg.sandbox_runner_token},
                                   json={"code": code, "stdin": stdin})
            response.raise_for_status()
            data = response.json()
            status, stdout = data["status"], data["stdout"]
            if type(status) is not int or status not in {3, 5, 11} or not isinstance(stdout, str) or len(stdout.encode()) > 65536:
                raise ValueError("Invalid sandbox response")
            return status, stdout
    except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError) as exc:
        raise EvaluatorUnavailable("Isolated sandbox unavailable; retry later") from exc


def execute_remote(code: str, stdin: str, cfg: Settings) -> tuple[int, str]:
    if cfg.remote_engine == "vercel-sandbox":
        return _execute_sandbox(code, stdin, cfg)
    if cfg.remote_engine != "judge0":
        raise EvaluatorUnavailable("Unsupported execution provider")
    if not cfg.judge0_base_url.strip():
        raise EvaluatorUnavailable("Judge0 is not configured")
    headers = {}
    if cfg.judge0_api_key and cfg.judge0_api_host:
        headers.update({"X-RapidAPI-Key": cfg.judge0_api_key, "X-RapidAPI-Host": cfg.judge0_api_host})
    elif cfg.judge0_auth_token:
        headers["X-Auth-Token"] = cfg.judge0_auth_token
    url = cfg.judge0_base_url.rstrip("/") + "/submissions"
    deadline = time.monotonic() + cfg.judge0_timeout_seconds
    try:
        with httpx.Client(timeout=cfg.judge0_timeout_seconds) as client:
            response = client.post(url, params={"base64_encoded":"true","wait":"false"},
                headers=headers, json={"source_code":_encode(code),"language_id":cfg.judge0_language_id,
                "stdin":_encode(stdin), "cpu_time_limit":2, "wall_time_limit":5, "memory_limit":128000,
                "enable_network":False})
            response.raise_for_status()
            token = response.json()["token"]
            while time.monotonic() < deadline:
                response = client.get(f"{url}/{token}", params={"base64_encoded":"true"}, headers=headers,
                                      timeout=max(0.1, deadline-time.monotonic()))
                response.raise_for_status()
                data = response.json()
                status = int(data["status"]["id"])
                if status >= 3:
                    if status in {13, 14}:
                        raise EvaluatorUnavailable("Judge0 infrastructure failure")
                    return status, _decode(data.get("stdout"))
                time.sleep(.3)
    except EvaluatorUnavailable:
        raise
    except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
        raise EvaluatorUnavailable("Judge0 unavailable; retry later") from exc
    raise EvaluatorUnavailable("Judge0 timed out; retry later")

def grade_stdout(code, cases, cfg):
    results = []
    for i, case in enumerate(cases, 1):
        status, stdout = execute_remote(code, case["stdin"], cfg)
        passed = status == 3 and stdout.strip() == case["expectedOutput"].strip()
        results.append({"id":f"t{i}", "name":f"Hidden test {i}", "passed":passed,
                        "detail":"Passed" if passed else "Output mismatch or execution error"})
    return results
