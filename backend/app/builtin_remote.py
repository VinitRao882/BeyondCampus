"""Run built-in tasks remotely; compare actual outputs against server-held expectations.
No pass/fail array or expected output is embedded in the remote harness.
"""
import json
from secrets import randbelow, token_hex
from .remote_runner import execute_remote

BOOTSTRAP = """
import json, sys, types
try:
    from fastapi import FastAPI, HTTPException
except ImportError:
    mod = types.ModuleType("fastapi")
    class HTTPException(Exception):
        def __init__(self, status_code, detail=""):
            self.status_code = status_code
            self.detail = detail
    class FastAPI:
        def get(self, *args, **kwargs):
            return lambda fn: fn
    mod.FastAPI, mod.HTTPException = FastAPI, HTTPException
    sys.modules["fastapi"] = mod
"""

ADAPTER = BOOTSTRAP + """
data = json.loads(sys.stdin.read())
ns = {}
exec(compile(CANDIDATE, "solution.py", "exec"), ns)
out = []
for case in data["cases"]:
    try:
        if data["kind"] == "invoice":
            ns["USERS_DB"] = case["db"]
            value = ns["get_invoice_summary"](case["user"])
        elif data["kind"] == "rate":
            buckets = {}
            value = [ns["allow_request"](buckets, user, t, limit=limit, window_sec=window)
                     for user, t, limit, window in case]
        else:
            value = [ns["sanitize_transcript"](text) for text in case]
        out.append({"value": value})
    except Exception as exc:
        out.append({"error": getattr(exc, "status_code", None)})
print(json.dumps(out, allow_nan=False))
"""

def invoice_cases():
    cases, expected = [], []
    for idx in range(5):
        user = "u_" + token_hex(4)
        paid = [100 + randbelow(900), 100 + randbelow(900)] if idx == 0 else (
            [100 + randbelow(900) for _ in range(3)] if idx == 4 else [])
        invoices = [{"amount":a,"status":"paid"} for a in paid]
        if idx in {0,3,4}:
            invoices.append({"amount":100 + randbelow(500), "status":"refunded" if idx==3 else "pending"})
        cases.append({"db":{} if idx==1 else {user:invoices}, "user":user})
        expected.append({"error":404} if idx==1 else {"value":{"user_id":user,"paid_count":len(paid),
            "total_paid":round(sum(paid),2),"average_invoice":round(sum(paid)/len(paid),2) if paid else 0.0}})
    return "invoice", cases, expected

def rate_cases():
    start=randbelow(1000)
    cases = [
        [["a",start+i,5,60] for i in range(6)],
        [["a",start+t,2,60] for t in [0,10,59.9,60]],
        [["a",start+i,3,60] for i in range(4)] + [["b",start+4,3,60]],
        [["a",start+t,1,10] for t in [0,5,10]],
        [["b",start+t,2,5] for t in [1,2,3,6]],
    ]
    expected=[]
    for case in cases:
        buckets={}
        result=[]
        for user,t,limit,window in case:
            q=buckets.setdefault(user,[])
            q[:]=[v for v in q if v>t-window]
            result.append(len(q)<limit)
            if result[-1]: q.append(t)
        expected.append({"value":result})
    return "rate",cases,expected

def redaction_cases():
    email=f"person{token_hex(3)}@example.edu"
    phone=str(9000000000+randbelow(99999999))
    cases=[[f"Reach me at {email}."],[f"Call +91 {phone}."],
           ["At IIT and Pune College we used FastAPI."],
           ["Raise HTTPException 404 when user_id is missing."],["","Clean answer"]]
    expected=[[email],[phone],["IIT","Pune College"],[],[]]
    return "redaction",cases,expected

def _matches(kind, idx, actual, expected):
    if kind != "redaction":
        if kind == "rate":
            values=actual.get("value") if isinstance(actual,dict) else None
            return isinstance(values,list) and all(type(v) is bool for v in values) and actual==expected
        return actual == expected
    if not isinstance(actual,dict) or not isinstance(actual.get("value"),list):
        return False
    values=actual["value"]
    if idx==4: return values==["","Clean answer"]
    if len(values)!=1 or not isinstance(values[0],str): return False
    text=values[0]
    if idx==3: return "HTTPException" in text and "404" in text
    marker=["[REDACTED-EMAIL]","[REDACTED-PHONE]","[REDACTED-INSTITUTION]"][idx]
    return marker in text and not any(v in text for v in expected)

def grade_builtin(code, task_id, labels, cfg):
    generators={"task-fastapi-001":invoice_cases,"task-python-002":rate_cases,"task-sql-003":redaction_cases}
    kind,cases,expected=generators[task_id]()
    status,stdout=execute_remote("CANDIDATE = "+repr(code)+"\n"+ADAPTER, json.dumps({"kind":kind,"cases":cases}), cfg)
    try:
        # Require a single JSON output, not a trailing candidate-controlled result.
        actual=json.loads(stdout) if status==3 else []
    except (ValueError,TypeError):
        actual=[]
    if not isinstance(actual,list) or len(actual)!=len(labels):
        actual=[None]*len(labels)
    results=[]
    for i,label in enumerate(labels):
        passed=_matches(kind,i,actual[i],expected[i])
        results.append({"id":f"t{i+1}","name":label,"passed":passed,"detail":"Passed" if passed else "Hidden assertion failed"})
    return results
