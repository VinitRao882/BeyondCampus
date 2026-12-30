import ast
import json
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any


from .remote_runner import EvaluatorUnavailable, grade_stdout
from .builtin_remote import grade_builtin
from .twist_remote import grade_twist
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


_INVOICE_TWIST_HARNESS = '''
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
labels = [
    ("tw1", "Backward compatibility: omitted discount_pct defaults to 0.0"),
    ("tw2", "Applies discount_pct (10%) to paid total_paid and average_invoice"),
    ("tw3", "Rejects out-of-range discount_pct (<0 or >100) cleanly"),
]
try:
    exec(compile(source, CANDIDATE_PATH, "exec"), namespace)
except Exception as exc:
    print(json.dumps([{"id": tid, "name": name, "passed": False, "detail": f"Syntax/runtime error: {exc}"} for tid, name in labels]))
    sys.exit(0)

fn = namespace.get("get_invoice_summary")
users_db = namespace.get("USERS_DB")
if not isinstance(users_db, dict):
    users_db = {}
    namespace["USERS_DB"] = users_db

users_db["u_tw"] = [
    {"amount": 1000.0, "status": "paid"},
    {"amount": 500.0, "status": "pending"},
    {"amount": 500.0, "status": "paid"},
]

if not callable(fn):
    print(json.dumps([{"id": tid, "name": name, "passed": False, "detail": "get_invoice_summary not found"} for tid, name in labels]))
    sys.exit(0)

results = []
try:
    base = fn("u_tw")
    ok = isinstance(base, dict) and base.get("total_paid") == 1500.0 and base.get("average_invoice") == 750.0
    results.append({"id": "tw1", "name": labels[0][1], "passed": bool(ok), "detail": "Default discount_pct=0.0 preserved" if ok else f"Got {base}"})
except Exception as exc:
    results.append({"id": "tw1", "name": labels[0][1], "passed": False, "detail": repr(exc)})

try:
    disc = fn("u_tw", discount_pct=10.0)
    ok = isinstance(disc, dict) and disc.get("total_paid") == 1350.0 and disc.get("average_invoice") == 675.0 and disc.get("paid_count") == 2
    results.append({"id": "tw2", "name": labels[1][1], "passed": bool(ok), "detail": "10% discount computed accurately" if ok else f"Got {disc}"})
except Exception as exc:
    results.append({"id": "tw2", "name": labels[1][1], "passed": False, "detail": repr(exc)})

try:
    bad = fn("u_tw", discount_pct=120.0)
    results.append({"id": "tw3", "name": labels[2][1], "passed": False, "detail": f"Expected HTTPException(400) or ValueError, got {bad}"})
except Exception as exc:
    ok = getattr(exc, "status_code", None) == 400 or isinstance(exc, ValueError)
    results.append({"id": "tw3", "name": labels[2][1], "passed": bool(ok), "detail": "Rejected invalid discount cleanly" if ok else repr(exc)})

print(json.dumps(results))
'''

_RATE_TWIST_HARNESS = '''
import json
import sys

CANDIDATE_PATH = sys.argv[1]
with open(CANDIDATE_PATH, "r", encoding="utf-8") as fh:
    source = fh.read()

namespace = {}
labels = [
    ("tw1", "Default cost=1 backward compatibility"),
    ("tw2", "Weighted request cost=3 consumes 3 slots accurately"),
]
try:
    exec(compile(source, CANDIDATE_PATH, "exec"), namespace)
except Exception as exc:
    print(json.dumps([{"id": tid, "name": name, "passed": False, "detail": f"Syntax/runtime error: {exc}"} for tid, name in labels]))
    sys.exit(0)

fn = namespace.get("allow_request")
if not callable(fn):
    print(json.dumps([{"id": tid, "name": name, "passed": False, "detail": "allow_request not found"} for tid, name in labels]))
    sys.exit(0)

results = []
try:
    b = {}
    ok = fn(b, "u1", 10, limit=2, window_sec=60) is True and fn(b, "u1", 11, limit=2, window_sec=60) is True and fn(b, "u1", 12, limit=2, window_sec=60) is False
    results.append({"id": "tw1", "name": labels[0][1], "passed": bool(ok), "detail": "Passed" if ok else "Failed default single-slot behavior"})
except Exception as exc:
    results.append({"id": "tw1", "name": labels[0][1], "passed": False, "detail": repr(exc)})

try:
    b = {}
    r1 = fn(b, "u1", 10, limit=5, window_sec=60, cost=3)
    r2 = fn(b, "u1", 15, limit=5, window_sec=60, cost=3)
    r3 = fn(b, "u1", 20, limit=5, window_sec=60, cost=2)
    ok = r1 is True and r2 is False and r3 is True
    results.append({"id": "tw2", "name": labels[1][1], "passed": bool(ok), "detail": f"seq={[r1, r2, r3]}"})
except Exception as exc:
    results.append({"id": "tw2", "name": labels[1][1], "passed": False, "detail": repr(exc)})

print(json.dumps(results))
'''

_REDACT_TWIST_HARNESS = '''
import json
import sys

CANDIDATE_PATH = sys.argv[1]
with open(CANDIDATE_PATH, "r", encoding="utf-8") as fh:
    source = fh.read()

namespace = {}
labels = [
    ("tw1", "Default call still masks emails & colleges"),
    ("tw2", "Masks custom extra_terms as [REDACTED-TERM]"),
]
try:
    exec(compile(source, CANDIDATE_PATH, "exec"), namespace)
except Exception as exc:
    print(json.dumps([{"id": tid, "name": name, "passed": False, "detail": f"Syntax/runtime error: {exc}"} for tid, name in labels]))
    sys.exit(0)

fn = namespace.get("sanitize_transcript")
if not callable(fn):
    print(json.dumps([{"id": tid, "name": name, "passed": False, "detail": "sanitize_transcript not found"} for tid, name in labels]))
    sys.exit(0)

results = []
try:
    out = fn("Email me at dev@test.edu.")
    ok = "[REDACTED-EMAIL]" in out and "dev@test.edu" not in out
    results.append({"id": "tw1", "name": labels[0][1], "passed": bool(ok), "detail": out})
except Exception as exc:
    results.append({"id": "tw1", "name": labels[0][1], "passed": False, "detail": repr(exc)})

try:
    out = fn("Worked on ProjectOrion at FinVault.", extra_terms=["ProjectOrion", "FinVault"])
    ok = "[REDACTED-TERM]" in out and "ProjectOrion" not in out and "FinVault" not in out
    results.append({"id": "tw2", "name": labels[1][1], "passed": bool(ok), "detail": out})
except Exception as exc:
    results.append({"id": "tw2", "name": labels[1][1], "passed": False, "detail": repr(exc)})

print(json.dumps(results))
'''

_TWIST_SPECS = {
    "task-fastapi-001": {
        "title": {
            "en": "Live Challenge Twist: Add Tiered Discount Rule",
            "hi": "लाइव चैलेंज ट्विस्ट: डिस्काउंट नियम जोड़ें",
        },
        "prompt": {
            "en": "Modify `get_invoice_summary(user_id, discount_pct=0.0)` to apply `discount_pct` (0–100) to paid totals and average, reject out-of-range discounts with HTTP 400 or ValueError, and preserve default `0.0` compatibility.",
            "hi": "`get_invoice_summary(user_id, discount_pct=0.0)` में `discount_pct` (0–100) लागू करें, अमान्य छूट पर HTTP 400 या ValueError लौटाएँ, और डिफ़ॉल्ट `0.0` व्यवहार सुरक्षित रखें।",
        },
        "harness": _INVOICE_TWIST_HARNESS,
        "labels": [
            "Backward compatibility: omitted discount_pct defaults to 0.0",
            "Applies discount_pct (10%) to paid total_paid and average_invoice",
            "Rejects out-of-range discount_pct (<0 or >100) cleanly",
        ],
    },
    "task-python-002": {
        "title": {
            "en": "Live Challenge Twist: Weighted Request Cost",
            "hi": "लाइव चैलेंज ट्विस्ट: वेटेड रिक्वेस्ट कॉस्ट",
        },
        "prompt": {
            "en": "Extend `allow_request(buckets, user_id, now_sec, limit=5, window_sec=60, cost=1)` so expensive endpoints consume `cost` slots atomically without blocking smaller requests that still fit.",
            "hi": "`allow_request(..., cost=1)` में भारी अनुरोधों के लिए `cost` स्लॉट की गिनती जोड़ें।",
        },
        "harness": _RATE_TWIST_HARNESS,
        "labels": [
            "Default cost=1 backward compatibility",
            "Weighted request cost=3 consumes 3 slots accurately",
        ],
    },
    "task-sql-003": {
        "title": {
            "en": "Live Challenge Twist: Runtime Proprietary Term Scrubbing",
            "hi": "लाइव चैलेंज ट्विस्ट: कस्टम गोपनीय शब्द मास्किंग",
        },
        "prompt": {
            "en": "Update `sanitize_transcript(text, extra_terms=None)` to scrub caller-supplied company/product terms with `[REDACTED-TERM]` while preserving all PII protections.",
            "hi": "`sanitize_transcript(text, extra_terms=None)` में कस्टम गोपनीय शब्दों को `[REDACTED-TERM]` से मास्क करें।",
        },
        "harness": _REDACT_TWIST_HARNESS,
        "labels": [
            "Default call still masks emails & colleges",
            "Masks custom extra_terms as [REDACTED-TERM]",
        ],
    },
}


def get_twist_spec(task_id: str) -> dict[str, Any]:
    spec = _TWIST_SPECS.get(task_id)
    if spec:
        return {"taskId": task_id, "twistTitle": spec["title"], "twistPrompt": spec["prompt"]}
    return {
        "taskId": task_id,
        "twistTitle": {
            "en": "Live Challenge Twist: Re-verify Adapted Solution",
            "hi": "लाइव चैलेंज ट्विस्ट: संशोधित समाधान की पुनर्जाँच",
        },
        "twistPrompt": {
            "en": "Refactor your solution to handle malformed or boundary stdin safely and re-verify against the hidden test suite.",
            "hi": "अपने समाधान को सीमा स्थितियों के लिए सुरक्षित बनाएँ और छिपे हुए टेस्ट के विरुद्ध पुनः सत्यापित करें।",
        },
    }


def evaluate_twist(code: str, task_id: str, settings: Settings | None = None, hidden_cases: list[dict[str, Any]] | None = None) -> list[dict[str, Any]]:
    """Run live adaptation twist verification after AST safety validation."""
    spec = _TWIST_SPECS.get(task_id)
    # Custom tasks use stdin and stdout; input() is valid inside the isolated runner.
    if not spec:
        if hidden_cases and settings and settings.remote_configured:
            if len(code) > MAX_CODE_CHARS:
                raise ValueError("Submission too long")
            return grade_stdout(code, hidden_cases, settings)
        if hidden_cases:
            raise EvaluatorUnavailable("An isolated execution provider is required for custom tasks")
        raise ValueError(f"Live twist not configured for task '{task_id}'")

    violation = validate_safe_python(code)
    if violation:
        labels = spec["labels"] if spec else ["Live adaptation check"]
        return [{"id": f"tw{i}", "name": lbl, "passed": False, "detail": violation} for i, lbl in enumerate(labels, 1)]

    if settings and settings.remote_configured:
        return grade_twist(code, task_id, spec["labels"], settings)

    if settings and (settings.production or not settings.allow_local_python_exec):
        raise EvaluatorUnavailable("Local twist execution is disabled in this environment")

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        candidate_file = tmp / "solution.py"
        harness_file = tmp / "twist_harness.py"
        candidate_file.write_text(code or "", encoding="utf-8")
        harness_file.write_text(spec["harness"], encoding="utf-8")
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
        except Exception as exc:
            err = str(exc)

    return [{"id": f"tw{i}", "name": lbl, "passed": False, "detail": err} for i, lbl in enumerate(spec["labels"], 1)]


def _failed_suite(detail: str, task_id: str = "task-fastapi-001") -> list[dict[str, Any]]:
    labels = _TASK_HARNESSES.get(task_id, _TASK_HARNESSES["task-fastapi-001"])[1]
    return [
        {"id": f"t{idx}", "name": label, "passed": False, "detail": detail}
        for idx, label in enumerate(labels, start=1)
    ]


def evaluate_submission(code: str, task_id: str = "task-fastapi-001", settings: Settings | None = None) -> list[dict[str, Any]]:
    """Validate AST safety and execute the candidate's solution against the task's hidden suite."""
    entry = _TASK_HARNESSES.get(task_id)
    if entry is None:
        raise ValueError(f"Task '{task_id}' does not have a configured evaluator")
    harness_source, _ = entry

    violation = validate_safe_python(code)
    if violation:
        return _failed_suite(violation, task_id)

    if settings and settings.remote_configured:
        return grade_builtin(code, task_id, entry[1], settings)
    if settings and (settings.production or not settings.allow_local_python_exec):
        raise EvaluatorUnavailable("An isolated execution provider is required; local execution is disabled")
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
                timeout=12,
                check=False,
            )
            if proc.returncode == 0 and proc.stdout.strip():
                try:
                    return json.loads(proc.stdout.strip().splitlines()[-1])
                except (ValueError, IndexError):
                    return _failed_suite("Invalid execution output", task_id)
            err = (proc.stderr or proc.stdout or "Execution failed").strip()
        except subprocess.TimeoutExpired:
            err = "Execution timed out after 12 seconds"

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
