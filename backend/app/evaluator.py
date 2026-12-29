import ast
import base64
import json
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

import httpx

from .config import Settings


MAX_CODE_CHARS = 16_000
BLOCKED_MODULES = {
    "os",
    "subprocess",
    "sys",
    "socket",
    "http",
    "urllib",
    "pathlib",
    "shutil",
    "ctypes",
    "importlib",
    "multiprocessing",
    "threading",
    "pty",
    "builtins",
}
BLOCKED_CALLS = {
    "open",
    "eval",
    "exec",
    "__import__",
    "compile",
    "breakpoint",
    "input",
    "getattr",
    "setattr",
    "delattr",
    "globals",
    "locals",
    "vars",
}
BLOCKED_ATTRS = {
    "__subclasses__",
    "__globals__",
    "__builtins__",
    "__import__",
    "__code__",
    "__closure__",
    "__mro__",
    "__base__",
    "__bases__",
}


def validate_safe_python(code: str) -> str | None:
    """AST static safety check before executing candidate code in subprocess."""
    if not isinstance(code, str) or not code.strip():
        return "Submission code cannot be empty."
    if len(code) > MAX_CODE_CHARS:
        return f"Submission exceeds {MAX_CODE_CHARS} character limit."

    try:
        tree = ast.parse(code)
    except SyntaxError as exc:
        return f"Syntax error on line {exc.lineno}: {exc.msg}"

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                root_pkg = alias.name.split(".")[0]
                if root_pkg in BLOCKED_MODULES:
                    return f"Blocked import '{root_pkg}' is not permitted in the assessment sandbox."
        elif isinstance(node, ast.ImportFrom) and node.module:
            root_pkg = node.module.split(".")[0]
            if root_pkg in BLOCKED_MODULES:
                return f"Blocked import from '{root_pkg}' is not permitted in the assessment sandbox."
        elif isinstance(node, ast.Call):
            if isinstance(node.func, ast.Name) and node.func.id in BLOCKED_CALLS:
                return f"Blocked built-in '{node.func.id}()' is not permitted in the assessment sandbox."
        elif isinstance(node, ast.Attribute) and node.attr in BLOCKED_ATTRS:
            return f"Blocked attribute '{node.attr}' is not permitted in the assessment sandbox."
    return None


_HARNESS_TEMPLATE = '''
import json
import sys
import types

try:
    from fastapi import FastAPI, HTTPException  # noqa: F401
except Exception:
    fastapi_mod = types.ModuleType("fastapi")
    class HTTPException(Exception):
        def __init__(self, status_code: int, detail: str = ""):
            super().__init__(detail)
            self.status_code = status_code
            self.detail = detail
    class FastAPI:
        def get(self, *args, **kwargs):
            return lambda fn: fn
    fastapi_mod.FastAPI = FastAPI
    fastapi_mod.HTTPException = HTTPException
    sys.modules["fastapi"] = fastapi_mod

CANDIDATE_PATH = sys.argv[1]
with open(CANDIDATE_PATH, "r", encoding="utf-8") as fh:
    source = fh.read()

namespace = {}
results = []

try:
    exec(compile(source, CANDIDATE_PATH, "exec"), namespace)
except Exception as exc:
    for tid, name in [
        ("t1", "Valid user with mixed paid/pending invoices"),
        ("t2", "Unknown user_id returns HTTP 404 (not 500)"),
        ("t3", "User with empty invoice list returns 0.0 average"),
        ("t4", "User with only refunded invoices"),
        ("t5", "Rounding precision & response schema check"),
    ]:
        results.append({"id": tid, "name": name, "passed": False, "detail": f"Syntax/runtime error: {exc}"})
    print(json.dumps(results))
    sys.exit(0)

fn = namespace.get("get_invoice_summary")
users_db = namespace.get("USERS_DB")
if not callable(fn):
    print(json.dumps([
        {"id": f"t{i}", "name": n, "passed": False, "detail": "Function get_invoice_summary(user_id) not found"}
        for i, n in enumerate([
            "Valid user with mixed paid/pending invoices",
            "Unknown user_id returns HTTP 404 (not 500)",
            "User with empty invoice list returns 0.0 average",
            "User with only refunded invoices",
            "Rounding precision & response schema check",
        ], 1)
    ]))
    sys.exit(0)

if not isinstance(users_db, dict):
    users_db = {}

users_db["u_101"] = [
    {"amount": 1200.0, "status": "paid"},
    {"amount": 400.0, "status": "pending"},
    {"amount": 800.0, "status": "paid"},
]
users_db["u_102"] = []
users_db["u_103"] = [{"amount": 500.0, "status": "refunded"}]
users_db["u_104"] = [
    {"amount": 100.0, "status": "paid"},
    {"amount": 200.0, "status": "paid"},
    {"amount": 350.0, "status": "paid"},
]

try:
    out = fn("u_101")
    ok = isinstance(out, dict) and out.get("paid_count") == 2 and out.get("total_paid") == 2000.0 and out.get("average_invoice") == 1000.0
    results.append({
        "id": "t1",
        "name": "Valid user with mixed paid/pending invoices",
        "passed": bool(ok),
        "detail": "Expected total_paid=2000.0, paid_count=2, average=1000.0" if ok else f"Got {out}",
    })
except Exception as exc:
    results.append({"id": "t1", "name": "Valid user with mixed paid/pending invoices", "passed": False, "detail": repr(exc)})

try:
    out = fn("u_missing_999")
    results.append({
        "id": "t2",
        "name": "Unknown user_id returns HTTP 404 (not 500)",
        "passed": False,
        "detail": f"Expected HTTPException(404), but returned {out}",
    })
except Exception as exc:
    status_code = getattr(exc, "status_code", None)
    ok = status_code == 404
    results.append({
        "id": "t2",
        "name": "Unknown user_id returns HTTP 404 (not 500)",
        "passed": bool(ok),
        "detail": "Raised HTTPException(status_code=404)" if ok else f"Raised {type(exc).__name__} instead of HTTP 404",
    })

try:
    out = fn("u_102")
    ok = isinstance(out, dict) and out.get("paid_count") == 0 and out.get("total_paid") == 0.0 and out.get("average_invoice") == 0.0
    results.append({
        "id": "t3",
        "name": "User with empty invoice list returns 0.0 average",
        "passed": bool(ok),
        "detail": "Zero-division guard returned average_invoice=0.0" if ok else f"Got {out}",
    })
except Exception as exc:
    results.append({"id": "t3", "name": "User with empty invoice list returns 0.0 average", "passed": False, "detail": repr(exc)})

try:
    out = fn("u_103")
    ok = isinstance(out, dict) and out.get("paid_count") == 0 and out.get("total_paid") == 0.0 and out.get("average_invoice") == 0.0
    results.append({
        "id": "t4",
        "name": "User with only refunded invoices",
        "passed": bool(ok),
        "detail": "Refunded invoices excluded and empty paid list handled" if ok else f"Got {out}",
    })
except Exception as exc:
    results.append({"id": "t4", "name": "User with only refunded invoices", "passed": False, "detail": repr(exc)})

try:
    out = fn("u_104")
    required = {"user_id", "paid_count", "total_paid", "average_invoice"}
    ok = isinstance(out, dict) and required.issubset(out.keys()) and out.get("average_invoice") == 216.67 and out.get("total_paid") == 650.0
    results.append({
        "id": "t5",
        "name": "Rounding precision & response schema check",
        "passed": bool(ok),
        "detail": "All 4 required keys present with 2-decimal rounding" if ok else f"Expected 216.67 average and exact keys; got {out}",
    })
except Exception as exc:
    results.append({"id": "t5", "name": "Rounding precision & response schema check", "passed": False, "detail": repr(exc)})

print(json.dumps(results))
'''


_RATE_LIMITER_HARNESS = '''
import json
import sys

CANDIDATE_PATH = sys.argv[1]
with open(CANDIDATE_PATH, "r", encoding="utf-8") as fh:
    source = fh.read()

namespace = {}
cases = [
    ("t1", "Burst limit enforcement (first 5 allowed, 6th blocked)"),
    ("t2", "Boundary expiry eviction at exact window edge"),
    ("t3", "Independent per-user buckets without leakage"),
    ("t4", "Blocked calls do not consume capacity for later windows"),
    ("t5", "Custom limit & window arguments supported"),
]

try:
    exec(compile(source, CANDIDATE_PATH, "exec"), namespace)
except Exception as exc:
    print(json.dumps([{"id": tid, "name": name, "passed": False, "detail": f"Syntax/runtime error: {exc}"} for tid, name in cases]))
    sys.exit(0)

fn = namespace.get("allow_request")
if not callable(fn):
    print(json.dumps([{"id": tid, "name": name, "passed": False, "detail": "Function allow_request(buckets, user_id, now_sec, limit=5, window_sec=60) not found"} for tid, name in cases]))
    sys.exit(0)

results = []
try:
    b = {}
    first5 = [fn(b, "u1", 10 + i, limit=5, window_sec=60) for i in range(5)]
    sixth = fn(b, "u1", 20, limit=5, window_sec=60)
    ok = all(first5) and sixth is False
    results.append({"id": "t1", "name": cases[0][1], "passed": bool(ok), "detail": f"first5={first5}, sixth={sixth}"})
except Exception as exc:
    results.append({"id": "t1", "name": cases[0][1], "passed": False, "detail": repr(exc)})

try:
    b = {}
    fn(b, "u1", 100.0, limit=2, window_sec=60)
    fn(b, "u1", 110.0, limit=2, window_sec=60)
    still_blocked = fn(b, "u1", 159.9, limit=2, window_sec=60)
    boundary_ok = fn(b, "u1", 160.0, limit=2, window_sec=60)
    ok = (still_blocked is False) and (boundary_ok is True)
    results.append({"id": "t2", "name": cases[1][1], "passed": bool(ok), "detail": f"at_159.9={still_blocked}, at_160.0={boundary_ok}"})
except Exception as exc:
    results.append({"id": "t2", "name": cases[1][1], "passed": False, "detail": repr(exc)})

try:
    b = {}
    for i in range(3):
        fn(b, "a", 10 + i, limit=3, window_sec=60)
    u_a_blocked = fn(b, "a", 15, limit=3, window_sec=60)
    u_b_allowed = fn(b, "b", 15, limit=3, window_sec=60)
    ok = (u_a_blocked is False) and (u_b_allowed is True)
    results.append({"id": "t3", "name": cases[2][1], "passed": bool(ok), "detail": f"a_blocked={u_a_blocked}, b_allowed={u_b_allowed}"})
except Exception as exc:
    results.append({"id": "t3", "name": cases[2][1], "passed": False, "detail": repr(exc)})

try:
    b = {}
    fn(b, "u1", 0, limit=1, window_sec=10)
    rejected = fn(b, "u1", 5, limit=1, window_sec=10)
    after = fn(b, "u1", 10, limit=1, window_sec=10)
    ok = (rejected is False) and (after is True)
    results.append({"id": "t4", "name": cases[3][1], "passed": bool(ok), "detail": f"rejected_at_5={rejected}, allowed_at_10={after}"})
except Exception as exc:
    results.append({"id": "t4", "name": cases[3][1], "passed": False, "detail": repr(exc)})

try:
    b = {}
    res = [fn(b, "u2", t, limit=2, window_sec=5) for t in (1, 2, 3, 6)]
    ok = res == [True, True, False, True]
    results.append({"id": "t5", "name": cases[4][1], "passed": bool(ok), "detail": f"seq={res}"})
except Exception as exc:
    results.append({"id": "t5", "name": cases[4][1], "passed": False, "detail": repr(exc)})

print(json.dumps(results))
'''

_REDACTION_HARNESS = '''
import json
import sys

CANDIDATE_PATH = sys.argv[1]
with open(CANDIDATE_PATH, "r", encoding="utf-8") as fh:
    source = fh.read()

namespace = {}
cases = [
    ("t1", "Email address masking"),
    ("t2", "Indian & spaced phone number masking"),
    ("t3", "Acronym & named institution masking"),
    ("t4", "Preserves technical explanation tokens"),
    ("t5", "Empty and clean strings stay safe"),
]

try:
    exec(compile(source, CANDIDATE_PATH, "exec"), namespace)
except Exception as exc:
    print(json.dumps([{"id": tid, "name": name, "passed": False, "detail": f"Syntax/runtime error: {exc}"} for tid, name in cases]))
    sys.exit(0)

fn = namespace.get("sanitize_transcript")
if not callable(fn):
    print(json.dumps([{"id": tid, "name": name, "passed": False, "detail": "Function sanitize_transcript(text) not found"} for tid, name in cases]))
    sys.exit(0)

results = []
try:
    out = fn("Reach me at alice.dev@college.edu for follow-up.")
    ok = "[REDACTED-EMAIL]" in out and "alice.dev@college.edu" not in out
    results.append({"id": "t1", "name": cases[0][1], "passed": bool(ok), "detail": out})
except Exception as exc:
    results.append({"id": "t1", "name": cases[0][1], "passed": False, "detail": repr(exc)})

try:
    out = fn("Call +91 9876543210 or 9123456789.")
    ok = "[REDACTED-PHONE]" in out and "9876543210" not in out and "9123456789" not in out
    results.append({"id": "t2", "name": cases[1][1], "passed": bool(ok), "detail": out})
except Exception as exc:
    results.append({"id": "t2", "name": cases[1][1], "passed": False, "detail": repr(exc)})

try:
    out = fn("At IIT Bombay and Pune College of Engineering we used FastAPI.")
    ok = "[REDACTED-INSTITUTION]" in out and "IIT" not in out and "Pune College of Engineering" not in out
    results.append({"id": "t3", "name": cases[2][1], "passed": bool(ok), "detail": out})
except Exception as exc:
    results.append({"id": "t3", "name": cases[2][1], "passed": False, "detail": repr(exc)})

try:
    out = fn("Raise HTTPException 404 when user_id is missing.")
    ok = "HTTPException" in out and "404" in out
    results.append({"id": "t4", "name": cases[3][1], "passed": bool(ok), "detail": out})
except Exception as exc:
    results.append({"id": "t4", "name": cases[3][1], "passed": False, "detail": repr(exc)})

try:
    ok = fn("") == "" and fn("Clean answer") == "Clean answer"
    results.append({"id": "t5", "name": cases[4][1], "passed": bool(ok), "detail": "Empty and clean strings handled"})
except Exception as exc:
    results.append({"id": "t5", "name": cases[4][1], "passed": False, "detail": repr(exc)})

print(json.dumps(results))
'''

_TASK_HARNESSES = {
    "task-fastapi-001": (
        _HARNESS_TEMPLATE,
        [
            "Valid user with mixed paid/pending invoices",
            "Unknown user_id returns HTTP 404 (not 500)",
            "User with empty invoice list returns 0.0 average",
            "User with only refunded invoices",
            "Rounding precision & response schema check",
        ],
    ),
    "task-python-002": (
        _RATE_LIMITER_HARNESS,
        [
            "Burst limit enforcement (first 5 allowed, 6th blocked)",
            "Boundary expiry eviction at exact window edge",
            "Independent per-user buckets without leakage",
            "Blocked calls do not consume capacity for later windows",
            "Custom limit & window arguments supported",
        ],
    ),
    "task-sql-003": (
        _REDACTION_HARNESS,
        [
            "Email address masking",
            "Indian & spaced phone number masking",
            "Acronym & named institution masking",
            "Preserves technical explanation tokens",
            "Empty and clean strings stay safe",
        ],
    ),
}


def _failed_suite(detail: str, task_id: str = "task-fastapi-001") -> list[dict[str, Any]]:
    labels = _TASK_HARNESSES.get(task_id, _TASK_HARNESSES["task-fastapi-001"])[1]
    return [
        {"id": f"t{idx}", "name": label, "passed": False, "detail": detail}
        for idx, label in enumerate(labels, start=1)
    ]


_RETRYABLE_STATUS_CODES = {429, 502, 503, 504}


def _decode_b64_text(value: str | None) -> str:
    if not value:
        return ""
    try:
        return base64.b64decode(value).decode("utf-8", errors="replace")
    except Exception:
        return str(value)


def _run_in_judge0(
    code: str,
    harness_source: str,
    task_id: str,
    cfg: Settings,
) -> list[dict[str, Any]] | None:
    """Execute candidate submission inside Judge0 CE / RapidAPI / self-hosted sandbox with async polling."""
    base_url = cfg.judge0_base_url.strip().rstrip("/")
    if not base_url:
        return None

    encoded_code = base64.b64encode((code or "").encode("utf-8")).decode("ascii")
    runner_script = (
        "import base64, sys, tempfile\n"
        f"_tmp = tempfile.NamedTemporaryFile('w', suffix='.py', delete=False, encoding='utf-8')\n"
        f"_tmp.write(base64.b64decode('{encoded_code}').decode('utf-8'))\n"
        "_tmp.close()\n"
        "sys.argv = ['harness.py', _tmp.name]\n"
        + harness_source
    )
    payload = {
        "source_code": base64.b64encode(runner_script.encode("utf-8")).decode("ascii"),
        "language_id": cfg.judge0_language_id,
        "stdin": "",
    }
    headers = {"Content-Type": "application/json"}
    if cfg.judge0_api_key.strip() and cfg.judge0_api_host.strip():
        headers["X-RapidAPI-Key"] = cfg.judge0_api_key.strip()
        headers["X-RapidAPI-Host"] = cfg.judge0_api_host.strip()
    elif cfg.judge0_auth_token.strip():
        headers["X-Auth-Token"] = cfg.judge0_auth_token.strip()

    try:
        data: dict[str, Any] | None = None
        submit_url = f"{base_url}/submissions?base64_encoded=true&wait=false"
        with httpx.Client(timeout=cfg.judge0_timeout_seconds) as client:
            for attempt in range(2):
                resp = client.post(submit_url, headers=headers, json=payload)
                if resp.status_code in _RETRYABLE_STATUS_CODES and attempt == 0:
                    time.sleep(0.8)
                    continue
                resp.raise_for_status()
                submit_data = resp.json()
                token = submit_data.get("token")
                if not token:
                    data = submit_data
                    break
                poll_url = f"{base_url}/submissions/{token}?base64_encoded=true"
                for _ in range(12):
                    time.sleep(0.75)
                    poll_resp = client.get(poll_url, headers=headers)
                    if poll_resp.status_code in _RETRYABLE_STATUS_CODES:
                        continue
                    poll_resp.raise_for_status()
                    poll_data = poll_resp.json()
                    status_id = int((poll_data.get("status") or {}).get("id") or 0)
                    if status_id >= 3:
                        data = poll_data
                        break
                if data is not None:
                    break
        if not data:
            return None
        stdout = _decode_b64_text(data.get("stdout"))
        if stdout.strip():
            return json.loads(stdout.strip().splitlines()[-1])
        err = (_decode_b64_text(data.get("stderr")) or _decode_b64_text(data.get("compile_output"))).strip()
        if err:
            return _failed_suite(err[:300], task_id)
    except Exception:
        return None
    return None


def _extract_starter_functions(starter_code: str) -> list[str]:
    try:
        tree = ast.parse(starter_code or "")
    except SyntaxError:
        return []
    return [
        node.name
        for node in tree.body
        if isinstance(node, ast.FunctionDef) and not node.name.startswith("_")
    ]


def _build_custom_harness(task: dict[str, Any]) -> tuple[str, list[str]]:
    starter_code = task.get("starterCode") or ""
    expected_funcs = _extract_starter_functions(starter_code)
    starter_norm = "".join(
        line.strip()
        for line in starter_code.splitlines()
        if line.strip() and not line.strip().startswith("#")
    )
    labels = [
        "Python syntax & AST safety validation",
        "Module loads without runtime errors",
        "Expected entry function(s) defined",
        "Solution implements logic beyond starter stub",
        "Clean sandbox execution check",
    ]
    harness = f"""
import ast
import json
import sys

CANDIDATE_PATH = sys.argv[1]
EXPECTED_FUNCS = {json.dumps(expected_funcs)}
STARTER_NORM = {json.dumps(starter_norm)}
LABELS = {json.dumps(labels)}

with open(CANDIDATE_PATH, "r", encoding="utf-8") as fh:
    source = fh.read()

results = [{{"id": "t1", "name": LABELS[0], "passed": True, "detail": "Passed AST safety and syntax checks"}}]
namespace = {{}}
loaded_ok = False
load_err = ""
try:
    exec(compile(source, CANDIDATE_PATH, "exec"), namespace)
    loaded_ok = True
except Exception as exc:
    load_err = repr(exc)

results.append({{
    "id": "t2",
    "name": LABELS[1],
    "passed": loaded_ok,
    "detail": "Module executed cleanly" if loaded_ok else f"Runtime error on import: {{load_err}}",
}})

callables = {{k for k, v in namespace.items() if callable(v) and not k.startswith("_")}}
if EXPECTED_FUNCS:
    missing = [name for name in EXPECTED_FUNCS if name not in callables]
    funcs_ok = loaded_ok and not missing
    funcs_detail = (
        f"Defined expected callable(s): {{', '.join(EXPECTED_FUNCS)}}"
        if funcs_ok
        else f"Missing callable(s): {{', '.join(missing)}}"
    )
else:
    funcs_ok = loaded_ok and bool(callables)
    funcs_detail = "Defined callable implementation" if funcs_ok else "Define at least one top-level function"

results.append({{"id": "t3", "name": LABELS[2], "passed": funcs_ok, "detail": funcs_detail}})

cand_norm = "".join(
    line.strip()
    for line in source.splitlines()
    if line.strip() and not line.strip().startswith("#")
)
changed_ok = loaded_ok and bool(cand_norm) and cand_norm != STARTER_NORM
results.append({{
    "id": "t4",
    "name": LABELS[3],
    "passed": changed_ok,
    "detail": "Code updated beyond starter template" if changed_ok else "Solution matches starter template unchanged",
}})

has_return_or_body = False
if loaded_ok:
    try:
        tree = ast.parse(source)
        fn_nodes = [n for n in ast.walk(tree) if isinstance(n, ast.FunctionDef)]
        has_return_or_body = any(len(fn.body) > 1 or not isinstance(fn.body[0], ast.Pass) for fn in fn_nodes) if fn_nodes else True
    except Exception:
        has_return_or_body = False

results.append({{
    "id": "t5",
    "name": LABELS[4],
    "passed": loaded_ok and funcs_ok and has_return_or_body,
    "detail": "Implementation body verified cleanly" if (loaded_ok and funcs_ok and has_return_or_body) else "Function body appears incomplete",
}})

print(json.dumps(results))
"""
    return harness, labels


def evaluate_submission(
    code: str,
    task_id: str = "task-fastapi-001",
    settings: Settings | None = None,
    custom_task: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    """Validate AST safety and execute in Judge0 (if configured) or isolated Python subprocess."""
    entry = _TASK_HARNESSES.get(task_id)
    if entry is None:
        if custom_task is None:
            raise ValueError(f"Task '{task_id}' does not have a configured evaluator")
        harness_source, custom_labels = _build_custom_harness(custom_task)
    else:
        harness_source, custom_labels = entry

    violation = validate_safe_python(code)
    if violation:
        if entry is None:
            return [
                {"id": f"t{idx}", "name": label, "passed": False, "detail": violation}
                for idx, label in enumerate(custom_labels, start=1)
            ]
        return _failed_suite(violation, task_id)

    if settings and settings.judge0_base_url.strip():
        remote_results = _run_in_judge0(code, harness_source, task_id, settings)
        if remote_results is not None:
            return remote_results

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        candidate_file = tmp / "solution.py"
        harness_file = tmp / "harness.py"
        candidate_file.write_text(code or "", encoding="utf-8")
        harness_file.write_text(harness_source, encoding="utf-8")

        try:
            proc = subprocess.run(
                [sys.executable, str(harness_file), str(candidate_file)],
                capture_output=True,
                text=True,
                timeout=4,
                check=False,
            )
            if proc.returncode == 0 and proc.stdout.strip():
                return json.loads(proc.stdout.strip().splitlines()[-1])
            err = (proc.stderr or proc.stdout or "Execution failed").strip()
        except subprocess.TimeoutExpired:
            err = "Execution timed out after 4 seconds"

    if entry is None:
        return [
            {"id": f"t{idx}", "name": label, "passed": False, "detail": err}
            for idx, label in enumerate(custom_labels, start=1)
        ]
    return _failed_suite(err, task_id)


def evaluate_fastapi_submission(code: str) -> list[dict[str, Any]]:
    """Backwards-compatible entry point for the default FastAPI debugging task."""
    return evaluate_submission(code, "task-fastapi-001")


def compute_rubric_score(passed_count: int, total_count: int, viva_score: int) -> int:
    test_weight = (passed_count / total_count) * 70 if total_count > 0 else 0
    viva_weight = min(30, max(0, viva_score))
    return round(test_weight + viva_weight)


def evaluate_viva_answers(answers: dict[str, str]) -> tuple[int, str]:
    q1 = (answers.get("vq-1") or "").lower()
    q2 = (answers.get("vq-2") or "").lower()

    q1_keywords = (
        "keyerror", "httpexception", "404", "500", "not in",
        "window", "bucket", "deque", "timestamp", "evict", "limit",
        "regex", "redact", "email", "phone", "pii", "mask",
        "edge", "raise", "error", "return", "guard", "validate",
    )
    q2_keywords = (
        "paid", "refund", "empty", "zero", "0.0", "len(",
        "boundary", "stale", "concurrent", "o(1)", "complexity",
        "institution", "token", "pattern", "false positive",
        "handle", "check", "test", "case", "state",
    )

    score = 0
    if len(q1) >= 25:
        score += 6
    if any(k in q1 for k in q1_keywords):
        score += 9
    if len(q2) >= 25:
        score += 6
    if any(k in q2 for k in q2_keywords):
        score += 9

    clamped = min(30, score)
    rating = (
        "Strong defense"
        if clamped >= 22
        else "Adequate defense"
        if clamped >= 12
        else "Needs clarification"
    )
    return clamped, rating
