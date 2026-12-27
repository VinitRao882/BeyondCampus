"""Judge0 execution client for BeyondCampus.

Supports:
- Public Judge0 CE (https://ce.judge0.com)
- RapidAPI Judge0 CE (JUDGE0_API_KEY + JUDGE0_API_HOST)
- Self-hosted Judge0 (JUDGE0_BASE_URL + optional JUDGE0_AUTH_TOKEN)

Because standard Judge0 Python sandboxes do not have FastAPI installed,
the test harness injects lightweight FastAPI / HTTPException shims so the
candidate's exact FastAPI endpoint code runs directly in Judge0.
"""

from __future__ import annotations

import asyncio
import base64
import json
import os
import re
import subprocess
import sys
import time
from typing import Any

import httpx

HARNESS_MARKER = "__BC_RESULT_JSON__"
RETRYABLE_STATUS_CODES = {502, 503, 504, 429}


def get_judge0_config() -> dict[str, Any]:
    base_url = os.getenv("JUDGE0_BASE_URL", "https://ce.judge0.com").strip().rstrip("/")
    api_key = os.getenv("JUDGE0_API_KEY", "").strip()
    api_host = os.getenv("JUDGE0_API_HOST", "").strip()
    auth_token = os.getenv("JUDGE0_AUTH_TOKEN", "").strip()
    language_id = int(os.getenv("JUDGE0_LANGUAGE_ID", "71"))
    timeout = float(os.getenv("JUDGE0_TIMEOUT_SECONDS", "20"))
    return {
        "base_url": base_url,
        "api_key": api_key,
        "api_host": api_host,
        "auth_token": auth_token,
        "language_id": language_id,
        "timeout": timeout,
        "mode": (
            "rapidapi"
            if api_key and api_host
            else "self-hosted"
            if "localhost" in base_url or "127.0.0.1" in base_url
            else "public-ce"
        ),
    }


def _build_test_harness(candidate_code: str) -> str:
    """Wrap candidate FastAPI code in a self-contained unittest harness."""
    # Encode candidate source as base64 so quotes/indentation never break the wrapper.
    encoded = base64.b64encode(candidate_code.encode("utf-8")).decode("ascii")
    return f'''
import base64
import json
import sys
import traceback
import types

MARKER = "{HARNESS_MARKER}"

# Lightweight FastAPI shim so candidate code runs cleanly in vanilla Python 3 Judge0
fastapi_mod = types.ModuleType("fastapi")

class HTTPException(Exception):
    def __init__(self, status_code: int, detail=None, headers=None):
        super().__init__(str(detail))
        self.status_code = status_code
        self.detail = detail
        self.headers = headers

class FastAPI:
    def __init__(self, *args, **kwargs):
        self.routes = {{}}

    def get(self, path, *args, **kwargs):
        def decorator(fn):
            self.routes[path] = fn
            return fn
        return decorator

    def post(self, path, *args, **kwargs):
        return self.get(path, *args, **kwargs)

fastapi_mod.FastAPI = FastAPI
fastapi_mod.HTTPException = HTTPException
sys.modules["fastapi"] = fastapi_mod

candidate_source = base64.b64decode("{encoded}").decode("utf-8")
namespace = {{}}

def emit(payload):
    print(MARKER + json.dumps(payload))

try:
    exec(compile(candidate_source, "solution.py", "exec"), namespace)
except Exception as exc:
    emit({{
        "compile_error": f"{{type(exc).__name__}}: {{exc}}",
        "traceback": traceback.format_exc(),
        "results": [],
    }})
    sys.exit(0)

fn = namespace.get("get_invoice_summary")
if not callable(fn):
    emit({{
        "compile_error": "Function `get_invoice_summary(user_id)` was not found.",
        "results": [],
    }})
    sys.exit(0)

EXPECTED_KEYS = {{"user_id", "paid_count", "total_paid", "average_invoice"}}
results = []

def record(test_id, name, passed, detail):
    results.append({{"id": test_id, "name": name, "passed": bool(passed), "detail": str(detail)}})

# Test 1: Valid user with mixed paid/pending invoices (u_101)
try:
    out = fn("u_101")
    ok = (
        isinstance(out, dict)
        and out.get("paid_count") == 2
        and abs(float(out.get("total_paid", -1)) - 2000.0) < 1e-6
        and abs(float(out.get("average_invoice", -1)) - 1000.0) < 1e-6
    )
    record(
        "t1",
        "Valid user with mixed paid/pending invoices",
        ok,
        f"Returned {{out}}" if ok else f"Expected paid_count=2, total_paid=2000.0, average_invoice=1000.0; got {{out}}",
    )
except Exception as exc:
    record("t1", "Valid user with mixed paid/pending invoices", False, f"Raised {{type(exc).__name__}}: {{exc}}")

# Test 2: Unknown user_id returns HTTP 404 (not 500)
try:
    out = fn("u_missing_999")
    record("t2", "Unknown user_id returns HTTP 404 (not 500)", False, f"Expected HTTPException(404), got {{out}}")
except HTTPException as exc:
    ok = exc.status_code == 404
    record(
        "t2",
        "Unknown user_id returns HTTP 404 (not 500)",
        ok,
        f"Raised HTTPException(status_code={{exc.status_code}}, detail={{exc.detail}})",
    )
except Exception as exc:
    record(
        "t2",
        "Unknown user_id returns HTTP 404 (not 500)",
        False,
        f"Unhandled {{type(exc).__name__}} (would become HTTP 500): {{exc}}",
    )

# Test 3: User with empty invoice list returns 0.0 average (u_102)
try:
    out = fn("u_102")
    ok = (
        isinstance(out, dict)
        and out.get("paid_count") == 0
        and float(out.get("total_paid", -1)) == 0.0
        and float(out.get("average_invoice", -1)) == 0.0
    )
    record(
        "t3",
        "User with empty invoice list returns 0.0 average",
        ok,
        f"Returned {{out}}" if ok else f"Expected zeros for u_102; got {{out}}",
    )
except Exception as exc:
    record("t3", "User with empty invoice list returns 0.0 average", False, f"Raised {{type(exc).__name__}}: {{exc}}")

# Test 4: User with only refunded invoices (u_103)
try:
    out = fn("u_103")
    ok = (
        isinstance(out, dict)
        and out.get("paid_count") == 0
        and float(out.get("total_paid", -1)) == 0.0
        and float(out.get("average_invoice", -1)) == 0.0
    )
    record(
        "t4",
        "User with only refunded invoices",
        ok,
        f"Returned {{out}}" if ok else f"Refunded invoice was not excluded; got {{out}}",
    )
except Exception as exc:
    record("t4", "User with only refunded invoices", False, f"Raised {{type(exc).__name__}}: {{exc}}")

# Test 5: Rounding precision & exact response schema check
try:
    users_db = namespace.get("USERS_DB")
    if isinstance(users_db, dict):
        users_db["__bc_round_test__"] = [
            {{"amount": 10.0, "status": "paid"}},
            {{"amount": 10.0, "status": "paid"}},
            {{"amount": 10.0, "status": "paid"}},
            {{"amount": 0.1, "status": "paid"}},
            {{"amount": 5.0, "status": "pending"}},
        ]
        out = fn("__bc_round_test__")
        users_db.pop("__bc_round_test__", None)
        keys_ok = isinstance(out, dict) and set(out.keys()) == EXPECTED_KEYS
        total_ok = keys_ok and out.get("total_paid") == round(30.1, 2)
        avg_ok = keys_ok and out.get("average_invoice") == round(30.1 / 4, 2)
        ok = keys_ok and total_ok and avg_ok and out.get("paid_count") == 4
        record(
            "t5",
            "Rounding precision & response schema check",
            ok,
            f"All 4 keys & 2-decimal rounding verified: {{out}}" if ok else f"Schema/rounding mismatch: {{out}}",
        )
    else:
        record("t5", "Rounding precision & response schema check", False, "USERS_DB dictionary not found")
except Exception as exc:
    record("t5", "Rounding precision & response schema check", False, f"Raised {{type(exc).__name__}}: {{exc}}")

emit({{"compile_error": None, "results": results}})
'''


def _b64(text: str) -> str:
    return base64.b64encode(text.encode("utf-8")).decode("ascii")


def _unb64(value: str | None) -> str:
    if not value:
        return ""
    try:
        return base64.b64decode(value).decode("utf-8", errors="replace")
    except Exception:
        return value


async def run_code_on_judge0(code: str) -> dict[str, Any]:
    """Submit wrapped candidate code to Judge0 and return parsed test results."""
    cfg = get_judge0_config()
    harness = _build_test_harness(code)

    headers: dict[str, str] = {"Content-Type": "application/json"}
    if cfg["api_key"]:
        headers["X-RapidAPI-Key"] = cfg["api_key"]
    if cfg["api_host"]:
        headers["X-RapidAPI-Host"] = cfg["api_host"]
    if cfg["auth_token"]:
        headers["X-Auth-Token"] = cfg["auth_token"]

    payload = {
        "language_id": cfg["language_id"],
        "source_code": _b64(harness),
        "stdin": _b64(""),
    }

    data: dict[str, Any] | None = None
    last_error: Exception | None = None
    submit_url = f"{cfg['base_url']}/submissions?base64_encoded=true&wait=false"

    async with httpx.AsyncClient(timeout=cfg["timeout"]) as client:
        # Step 1: submit asynchronously with brief retries on 502/503/504/429
        for attempt in range(2):
            try:
                resp = await client.post(submit_url, headers=headers, json=payload)
                if resp.status_code in RETRYABLE_STATUS_CODES and attempt == 0:
                    await asyncio.sleep(0.8)
                    continue
                resp.raise_for_status()
                submit_data = resp.json()
                token = submit_data.get("token")
                if not token:
                    data = submit_data
                    break

                # Step 2: poll until status.id >= 3 (done processing)
                poll_url = f"{cfg['base_url']}/submissions/{token}?base64_encoded=true"
                for _ in range(12):
                    await asyncio.sleep(0.75)
                    poll_resp = await client.get(poll_url, headers=headers)
                    if poll_resp.status_code in RETRYABLE_STATUS_CODES:
                        continue
                    poll_resp.raise_for_status()
                    poll_data = poll_resp.json()
                    status_id = int((poll_data.get("status") or {}).get("id") or 0)
                    if status_id >= 3:
                        data = poll_data
                        break
                if data is not None:
                    break
                raise RuntimeError("Judge0 submission timed out while queued")
            except (httpx.HTTPStatusError, httpx.RequestError, RuntimeError) as exc:
                last_error = exc
                if attempt == 0:
                    await asyncio.sleep(0.8)
                    continue
                raise

    if data is None:
        raise RuntimeError(str(last_error or "Judge0 returned no response"))

    stdout = _unb64(data.get("stdout"))
    stderr = _unb64(data.get("stderr"))
    compile_output = _unb64(data.get("compile_output"))
    status_desc = (data.get("status") or {}).get("description", "Unknown")

    parsed: dict[str, Any] | None = None
    for line in reversed(stdout.splitlines()):
        if HARNESS_MARKER in line:
            raw_json = line.split(HARNESS_MARKER, 1)[1].strip()
            parsed = json.loads(raw_json)
            break

    if parsed is None:
        detail = (compile_output or stderr or stdout or status_desc).strip()
        raise RuntimeError(f"Judge0 returned no test marker (status: {status_desc}): {detail[:300]}")

    if parsed.get("compile_error"):
        error_msg = parsed["compile_error"]
        return {
            "engine": "judge0",
            "judge0Mode": cfg["mode"],
            "judge0Token": data.get("token"),
            "executionTime": data.get("time"),
            "memoryKb": data.get("memory"),
            "status": status_desc,
            "stderr": stderr or error_msg,
            "results": [
                {"id": "t1", "name": "Valid user with mixed paid/pending invoices", "passed": False, "detail": error_msg},
                {"id": "t2", "name": "Unknown user_id returns HTTP 404 (not 500)", "passed": False, "detail": error_msg},
                {"id": "t3", "name": "User with empty invoice list returns 0.0 average", "passed": False, "detail": error_msg},
                {"id": "t4", "name": "User with only refunded invoices", "passed": False, "detail": error_msg},
                {"id": "t5", "name": "Rounding precision & response schema check", "passed": False, "detail": error_msg},
            ],
        }

    return {
        "engine": "judge0",
        "judge0Mode": cfg["mode"],
        "judge0Token": data.get("token"),
        "executionTime": data.get("time"),
        "memoryKb": data.get("memory"),
        "status": status_desc,
        "stderr": stderr.strip() or None,
        "results": parsed.get("results", []),
    }


def is_local_python_enabled() -> bool:
    return os.getenv("ALLOW_LOCAL_PYTHON_EXEC", "false").strip().lower() in {
        "1",
        "true",
        "yes",
        "on",
    }


def _run_local_python_sync(code: str) -> dict[str, Any]:
    """Run the exact test harness in a local Python subprocess (DEV/DEMO ONLY)."""
    harness = _build_test_harness(code)
    start = time.perf_counter()
    proc = subprocess.run(
        [sys.executable, "-c", harness],
        capture_output=True,
        text=True,
        timeout=3,
        check=False,
    )
    elapsed = round(time.perf_counter() - start, 3)

    parsed: dict[str, Any] | None = None
    for line in reversed((proc.stdout or "").splitlines()):
        if HARNESS_MARKER in line:
            parsed = json.loads(line.split(HARNESS_MARKER, 1)[1].strip())
            break

    if parsed is None:
        detail = (proc.stderr or proc.stdout or "No test output produced").strip()
        raise RuntimeError(f"Local Python execution failed: {detail[:300]}")

    if parsed.get("compile_error"):
        error_msg = parsed["compile_error"]
        return {
            "engine": "local-python",
            "judge0Mode": "local-dev",
            "judge0Token": None,
            "executionTime": str(elapsed),
            "memoryKb": None,
            "status": "Runtime Error",
            "stderr": (proc.stderr or error_msg).strip(),
            "results": [
                {"id": "t1", "name": "Valid user with mixed paid/pending invoices", "passed": False, "detail": error_msg},
                {"id": "t2", "name": "Unknown user_id returns HTTP 404 (not 500)", "passed": False, "detail": error_msg},
                {"id": "t3", "name": "User with empty invoice list returns 0.0 average", "passed": False, "detail": error_msg},
                {"id": "t4", "name": "User with only refunded invoices", "passed": False, "detail": error_msg},
                {"id": "t5", "name": "Rounding precision & response schema check", "passed": False, "detail": error_msg},
            ],
        }

    return {
        "engine": "local-python",
        "judge0Mode": "local-dev",
        "judge0Token": None,
        "executionTime": str(elapsed),
        "memoryKb": None,
        "status": "Accepted (Local Python)",
        "stderr": (proc.stderr or "").strip() or None,
        "results": parsed.get("results", []),
    }


async def run_local_python_harness(code: str) -> dict[str, Any]:
    return await asyncio.to_thread(_run_local_python_sync, code)


def _extract_function_body(code: str) -> str:
    """Scope simulator checks to get_invoice_summary so USERS_DB literals don't false-positive."""
    marker = "def get_invoice_summary"
    idx = (code or "").find(marker)
    return code[idx:] if idx != -1 else (code or "")


def run_local_simulator(code: str) -> dict[str, Any]:
    """Regex-based fallback simulator used only when Judge0 and local Python are unavailable."""
    normalized = _extract_function_body(code)
    has_404 = bool(
        re.search(r"HTTPException\s*\(", normalized)
        and re.search(r"404", normalized)
        and re.search(r"(not in|get\()", normalized)
    )
    filters_paid = bool(
        re.search(r"""["']paid["']""", normalized) and re.search(r"status", normalized)
    )
    guards_zero = bool(
        re.search(r"(if\s+\w+\s+else\s+0|len\([^)]+\)\s*==\s*0|if\s+not\s+\w+|max\()", normalized)
    )
    has_schema = all(
        re.search(rf"""["']{k}["']""", normalized)
        for k in ("user_id", "paid_count", "total_paid", "average_invoice")
    )
    has_round = bool(re.search(r"round\s*\(", normalized))

    results = [
        {
            "id": "t1",
            "name": "Valid user with mixed paid/pending invoices",
            "passed": filters_paid and has_schema,
            "detail": (
                "Expected total_paid=2000.0, paid_count=2, average=1000.0"
                if filters_paid and has_schema
                else 'Did not filter invoices to status == "paid" before summing'
            ),
        },
        {
            "id": "t2",
            "name": "Unknown user_id returns HTTP 404 (not 500)",
            "passed": has_404,
            "detail": (
                "Raised HTTPException(status_code=404)"
                if has_404
                else "Unhandled KeyError causes HTTP 500 when user_id is missing"
            ),
        },
        {
            "id": "t3",
            "name": "User with empty invoice list returns 0.0 average",
            "passed": guards_zero and has_schema,
            "detail": (
                "Zero-division guard returned average_invoice=0.0"
                if guards_zero and has_schema
                else "Division by zero raised when invoice list is empty"
            ),
        },
        {
            "id": "t4",
            "name": "User with only refunded invoices",
            "passed": filters_paid and guards_zero,
            "detail": (
                "Refunded invoices excluded and empty paid list handled"
                if filters_paid and guards_zero
                else "Refunded invoice counted or ZeroDivisionError after filtering"
            ),
        },
        {
            "id": "t5",
            "name": "Rounding precision & response schema check",
            "passed": filters_paid and has_schema and has_round,
            "detail": (
                "All 4 required keys present with 2-decimal rounding"
                if filters_paid and has_schema and has_round
                else "Ensure non-paid invoices are excluded, all 4 keys exist, and round(..., 2) is used"
            ),
        },
    ]

    return {
        "engine": "local-simulator",
        "judge0Mode": "fallback",
        "judge0Token": None,
        "executionTime": None,
        "memoryKb": None,
        "status": "Simulated",
        "stderr": None,
        "results": results,
    }
