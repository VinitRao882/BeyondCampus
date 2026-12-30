"""Remote Live Twist grading: compare actual values on the trusted API."""
import json
from secrets import randbelow, token_hex

from .builtin_remote import BOOTSTRAP
from .remote_runner import execute_remote


# Only input and invocation logic are sent to the isolated runner.
# The expected values and grading decisions stay in FastAPI.
ADAPTER = BOOTSTRAP + """
data = json.loads(sys.stdin.read())
ns = {}
exec(compile(CANDIDATE, "solution.py", "exec"), ns)
out = []
for case in data["cases"]:
    try:
        if data["kind"] == "invoice":
            ns["USERS_DB"] = case["db"]
            values = []
            for kwargs in case["calls"]:
                try:
                    values.append({"value": ns["get_invoice_summary"](case["user"], **kwargs)})
                except Exception as exc:
                    values.append({"error": getattr(exc, "status_code", None),
                                   "valueError": isinstance(exc, ValueError)})
            value = values
        elif data["kind"] == "rate":
            buckets = {}
            value = [ns["allow_request"](buckets, user, now, limit=limit, window_sec=window, **kw)
                     for user, now, limit, window, kw in case]
        else:
            value = ns["sanitize_transcript"](case["text"], **case["kwargs"])
        out.append({"value": value})
    except Exception:
        out.append({"error": True})
print(json.dumps(out, allow_nan=False))
"""


def _invoice():
    user = "u_" + token_hex(4)
    amounts = [100 + randbelow(900), 100 + randbelow(900)]
    db = {user: [{"amount": a, "status": "paid"} for a in amounts] +
                 [{"amount": 100 + randbelow(900), "status": "pending"}]}
    cases = [{"user": user, "db": db, "calls": calls} for calls in (
        [{}], [{"discount_pct": 10.0}], [{"discount_pct": -1.0}, {"discount_pct": 120.0}])]
    expected = []
    for discount in (0, 10):
        total = sum(amounts) * (1 - discount / 100)
        expected.append({"total_paid": round(total, 2), "average_invoice": round(total / 2, 2),
                         "paid_count": 2})
    return "invoice", cases, expected


def _rate():
    user = token_hex(4)
    now = randbelow(1000)
    cases = [
        [[user, now + i, 2, 60, {}] for i in range(3)],
        [[user, now + i * 5, 5, 60, {"cost": cost}] for i, cost in enumerate((3, 3, 2))],
    ]
    return "rate", cases, [[True, True, False], [True, False, True]]


def _redaction():
    email = "dev" + token_hex(3) + "@example.edu"
    terms = ["Project" + token_hex(3), "Company" + token_hex(3)]
    cases = [
        {"text": f"Email me at {email}.", "kwargs": {}},
        {"text": f"Worked on {terms[0]} at {terms[1]}.", "kwargs": {"extra_terms": terms}},
    ]
    return "redaction", cases, [("[REDACTED-EMAIL]", [email]), ("[REDACTED-TERM]", terms)]


def _passes(kind, index, result, expected):
    if not isinstance(result, dict) or "value" not in result:
        return False
    value = result["value"]
    if kind == "invoice":
        if not isinstance(value, list):
            return False
        if index == 2:
            return len(value) == 2 and all(
                isinstance(item, dict) and (item.get("error") == 400 or item.get("valueError") is True)
                for item in value
            )
        if len(value) != 1 or not isinstance(value[0], dict):
            return False
        actual = value[0].get("value")
        return isinstance(actual, dict) and all(actual.get(k) == v for k, v in expected[index].items())
    if kind == "rate":
        return isinstance(value, list) and all(type(v) is bool for v in value) and value == expected[index]
    marker, terms = expected[index]
    return isinstance(value, str) and marker in value and all(term.lower() not in value.lower() for term in terms)


def grade_twist(code, task_id, labels, settings):
    kind, cases, expected = {
        "task-fastapi-001": _invoice,
        "task-python-002": _rate,
        "task-sql-003": _redaction,
    }[task_id]()
    status, stdout = execute_remote("CANDIDATE = " + repr(code) + "\n" + ADAPTER,
                                    json.dumps({"kind": kind, "cases": cases}), settings)
    try:
        actual = json.loads(stdout) if status == 3 else []
    except (ValueError, TypeError):
        actual = []
    if not isinstance(actual, list) or len(actual) != len(labels):
        actual = [None] * len(labels)
    results = []
    for i, label in enumerate(labels):
        passed = _passes(kind, i, actual[i], expected)
        results.append({"id": f"tw{i+1}", "name": label, "passed": passed,
                        "detail": "Passed" if passed else "Live twist assertion failed"})
    return results
