import ast
import json
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any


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
BLOCKED_CALLS = {"open", "eval", "exec", "__import__", "compile", "breakpoint", "input"}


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


def _failed_suite(detail: str) -> list[dict[str, Any]]:
    return [
        {"id": f"t{idx}", "name": label, "passed": False, "detail": detail}
        for idx, label in enumerate(
            [
                "Valid user with mixed paid/pending invoices",
                "Unknown user_id returns HTTP 404 (not 500)",
                "User with empty invoice list returns 0.0 average",
                "User with only refunded invoices",
                "Rounding precision & response schema check",
            ],
            start=1,
        )
    ]


def evaluate_fastapi_submission(code: str) -> list[dict[str, Any]]:
    """Validate AST safety and execute the candidate's FastAPI solution in an isolated subprocess."""
    violation = validate_safe_python(code)
    if violation:
        return _failed_suite(violation)

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        candidate_file = tmp / "solution.py"
        harness_file = tmp / "harness.py"
        candidate_file.write_text(code or "", encoding="utf-8")
        harness_file.write_text(_HARNESS_TEMPLATE, encoding="utf-8")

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

    return _failed_suite(err)


def compute_rubric_score(passed_count: int, total_count: int, viva_score: int) -> int:
    test_weight = (passed_count / total_count) * 70 if total_count > 0 else 0
    viva_weight = min(30, max(0, viva_score))
    return round(test_weight + viva_weight)


def evaluate_viva_answers(answers: dict[str, str]) -> tuple[int, str]:
    q1 = (answers.get("vq-1") or "").lower()
    q2 = (answers.get("vq-2") or "").lower()

    score = 0
    if len(q1) >= 25:
        score += 6
    if any(k in q1 for k in ("keyerror", "httpexception", "404", "500", "not in")):
        score += 9
    if len(q2) >= 25:
        score += 6
    if any(k in q2 for k in ("paid", "refund", "empty", "zero", "0.0", "len(")):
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
