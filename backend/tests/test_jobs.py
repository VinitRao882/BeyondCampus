"""Private job pipeline: API authorization, proof/consent integration and CAS races."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from threading import Barrier

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app import auth, jobs, rounds
from app.auth import AuthUser
from app.config import Settings
from app.main import create_app
from app.seed import TASK_BRIEF
from app.store import LocalSqliteStore

TASK = "owned-job-task"
Q = "?roundId=" + TASK
PAYLOAD = {"taskId": TASK, "title": "Python intern", "description": "Build and test a small Python service."}


def h(who):
    return {"Authorization": "Bearer " + who}


def base(who):
    return "BC-" + sha256(who.encode()).hexdigest()[:24].upper()


@pytest.fixture
def setup(tmp_path, monkeypatch):
    settings = Settings(_env_file=None, jobs_enabled=True, auth_required=True,
                        supabase_url="https://synthetic.invalid", supabase_anon_key="synthetic",
                        judge0_base_url="https://synthetic.invalid", sqlite_path=str(tmp_path/"jobs.db"))
    roles = {"r1":"recruiter", "r2":"recruiter", "reviewer":"reviewer",
             "alice":"candidate", "bob":"candidate", "charlie":"candidate"}
    monkeypatch.setattr(auth, "_verify_supabase_jwt", lambda token, _: AuthUser(token, token+"@example.test", roles[token], token+" Public"))
    monkeypatch.setattr("app.remote_runner.execute_remote", lambda *a, **kw: (3, "6"))
    store = LocalSqliteStore(settings.sqlite_path)
    for tid, owner in [(TASK,"r1"), ("other-job-task","r2"), ("fresh-r1-task","r1")]:
        store.create_task(dict(TASK_BRIEF, id=tid, hiddenCases=[{"stdin":"3","expectedOutput":"6"}],
                               recruiterInfo={"companyName":"Synthetic", "recruiterUserId":owner}))
    return TestClient(create_app(settings,store)), store, settings


def post(client, payload=PAYLOAD, who="r1"):
    return client.post("/api/v1/recruiter/jobs", headers=h(who), json=payload)


def apply(client, jid, who="alice"):
    return client.post("/api/v1/jobs/"+jid+"/apply", headers=h(who))


def pipeline(client, jid, who="r1"):
    return client.get("/api/v1/recruiter/jobs/"+jid+"/pipeline", headers=h(who))


def close(client, jid, who="r1"):
    return client.post("/api/v1/recruiter/jobs/"+jid+"/close", headers=h(who))


def mine(client, who="alice"):
    return client.get("/api/v1/candidate/applications", headers=h(who)).json()


def test_job_ownership_validation_and_discovery(setup):
    client, store, _ = setup
    assert post(client, who="alice").status_code == 403
    assert post(client, who="reviewer").status_code == 403
    assert post(client, who="r2").status_code == 404
    assert post(client, dict(PAYLOAD, taskId="task-fastapi-001")).status_code == 404
    assert post(client, dict(PAYLOAD, taskId="legacy")).status_code == 404
    assert post(client, dict(PAYLOAD,title="   ")).status_code == 422
    eligible = client.get("/api/v1/recruiter/jobs", headers=h("r1")).json()["eligibleTasks"]
    assert {t["id"] for t in eligible} == {TASK,"fresh-r1-task"}
    created = post(client)
    assert created.status_code == 201, created.text
    job = created.json()
    assert "recruiter_id" not in job and "recruiterUserId" not in job
    assert post(client).status_code == 409
    assert pipeline(client,job["id"],"r2").status_code == 404
    assert close(client,job["id"],"r2").status_code == 404
    assert apply(client,job["id"],"r1").status_code == 403
    assert client.get("/api/v1/jobs").status_code == 401
    public = client.get("/api/v1/jobs", headers=h("alice"))
    assert public.headers["cache-control"] == "no-store"
    assert public.json() == [job]
    assert client.get("/api/v1/recruiter/jobs", headers=h("r2")).json()["jobs"] == []
    assert store.get_task(TASK)["recruiterInfo"]["recruiterUserId"] == "r1"


def test_full_job_application_assessment_and_consent(setup):
    client, store, settings = setup
    jid = post(client).json()["id"]
    first = apply(client,jid)
    assert first.status_code == 200
    assert first.json()["stage"] == "applied"
    assert "candidateAlias" not in first.json()
    assert apply(client,jid).json() == first.json()
    assert client.post("/api/v1/admin/users/role", headers=h("reviewer"), json={"userId":"alice","role":"recruiter"}).status_code == 403
    assert mine(client,"bob") == []
    assert apply(client,jid,"charlie").status_code == 200
    cohort = pipeline(client,jid).json()["applications"]
    assert len(cohort) == 2
    alias = rounds.alias(settings.proof_signing_secret,TASK,base("alice"))
    assert alias in str(cohort) and base("alice") not in str(cohort)
    assert "candidate_key" not in str(cohort) and "alice" not in str(cohort)

    def assessment(who):
        sub = client.post("/api/v1/submissions/run", headers=h(who), json={"taskId":TASK,"code":"print(int(input())*2)"})
        assert sub.status_code == 200, sub.text
        sid = sub.json()["submissionId"]
        viva = client.post("/api/v1/viva/submit", headers=h(who), json={"submissionId":sid,"answers":{
            "vq-1":"I handle HTTPException 404 for missing input with error checking.",
            "vq-2":"I handle an empty input and zero explicitly to avoid invalid results."}})
        assert viva.status_code == 200, viva.text
        return sid, viva.json()["token"]

    bob_sid, _ = assessment("bob")
    assert client.post("/api/v1/candidates/publish-live"+Q, headers=h("bob"), json={"submissionId":bob_sid}).status_code == 409
    assert client.post("/api/v1/candidates/publish-live", headers=h("bob"), json={"submissionId":bob_sid}).status_code == 409
    sid, token = assessment("alice")
    pub = client.post("/api/v1/candidates/publish-live"+Q, headers=h("alice"), json={"submissionId":sid})
    assert pub.status_code == 200, pub.text
    assert mine(client)[0]["stage"] == "assessed"
    assert client.post("/api/v1/recruiter/lock-scores"+Q, headers=h("r1")).status_code == 409
    assert close(client,jid).status_code == 200
    assert close(client,jid).json()["status"] == "closed"
    assert client.get("/api/v1/jobs", headers=h("bob")).json() == []
    assert apply(client,jid,"bob").status_code == 409
    assert apply(client,jid).status_code == 200
    # Existing applicant can still submit after applications close, until scores lock.
    assert client.post("/api/v1/candidates/publish-live"+Q, headers=h("alice"), json={"submissionId":sid}).status_code == 200
    assert client.patch("/api/v1/recruiter/cutoff"+Q, headers=h("r1"), json={"cutoff":40}).status_code == 200
    assert client.post("/api/v1/recruiter/lock-scores"+Q, headers=h("r1")).status_code == 200
    assert mine(client)[0]["stage"] == "shortlisted"
    assert mine(client,"charlie")[0]["stage"] == "assessment_closed"
    assert client.post("/api/v1/candidates/publish-live"+Q, headers=h("alice"), json={"submissionId":sid}).status_code == 409
    sent = client.post("/api/v1/recruiter/invitations"+Q, headers=h("r1"), json={"candidateId":alias})
    assert sent.status_code == 200, sent.text
    assert mine(client)[0]["stage"] == "invited"
    assert sent.json()["candidates"][0]["identity"] is None
    inv = client.get("/api/v1/candidate/invitations", headers=h("alice")).json()[0]
    assert client.post("/api/v1/candidate/invitations/"+inv["id"]+"/respond"+Q, headers=h("alice"), json={"decision":"accepted"}).status_code == 200
    assert mine(client)[0]["stage"] == "accepted"
    accepted = client.get("/api/v1/state"+Q, headers=h("r1")).json()["candidates"][0]
    assert accepted["identity"]["realName"] == "alice Public"
    data = pipeline(client,jid).json()
    assert "identity" not in str(data) and sid not in str(data) and token not in str(data)
    assert next(a for a in data["applications"] if a["candidateAlias"]==alias)["stage"] == "accepted"
    assert client.post("/api/v1/proof/verify",json={"token":token}).json()["valid"]
    assert store.get_submission(sid)["proofToken"] == token


def test_reject_existing_round_and_unrelated_round_unchanged(setup):
    client, store, cfg = setup
    row = dict(id=base("alice"),label="Candidate",taskId=TASK,identity={"realName":"Private"},
               rubricScore=80,evidenceStatus="verified",reviewerDecision={})
    rounds.publish(store,TASK,row,cfg.proof_signing_secret)
    before = rounds.read_round(store,TASK)
    assert post(client).status_code == 409
    assert rounds.read_round(store,TASK) == before
    # No job attached: existing independently published assessment can lock normally.
    assert client.post("/api/v1/recruiter/lock-scores"+Q, headers=h("r1")).status_code == 200


def test_concurrent_duplicate_and_close_are_serialized(setup):
    client, store, _ = setup
    jid = post(client).json()["id"]
    with ThreadPoolExecutor(max_workers=5) as pool:
        results = list(pool.map(lambda _: apply(client,jid), range(5)))
    assert all(r.status_code == 200 for r in results)
    assert len({r.json()["appliedAt"] for r in results}) == 1
    gate = Barrier(2)
    def go_apply():
        gate.wait()
        return apply(client,jid,"bob").status_code
    def go_close():
        gate.wait()
        return close(client,jid).status_code
    with ThreadPoolExecutor(max_workers=2) as pool:
        a, b = pool.submit(go_apply), pool.submit(go_close)
        admission, closure = a.result(), b.result()
    assert closure == 200 and admission in (200,409)
    assert len(mine(client,"bob")) == (admission == 200)
    assert apply(client,jid,"charlie").status_code == 409
    assert len(jobs._table_rows(store,"applications",job_id=jid)) == 1+(admission==200)


def test_job_attachment_invalidates_old_round_snapshot(setup,monkeypatch):
    client, store, cfg = setup
    # Pause the CAS publication after the original validation, attach a job,
    # then allow publication to retry; it must observe the new job and fail.
    initial_validate = jobs.require_application
    finished = False
    def overlapping_validate(state):
        nonlocal finished
        initial_validate(store,TASK,base("alice"),state)
        if not finished:
            finished = True
            assert post(client).status_code == 201
    row = dict(id=base("alice"),label="Candidate",taskId=TASK,identity={"realName":"Private"},
               rubricScore=80,evidenceStatus="verified",reviewerDecision={})
    with pytest.raises(HTTPException) as e:
        rounds.publish(store,TASK,row,cfg.proof_signing_secret,validate=overlapping_validate)
    assert e.value.status_code == 409
    state = rounds.read_round(store,TASK)[1]
    assert state["entries"] == {} and state["jobId"]


def test_feature_disabled_does_not_query_jobs(setup,monkeypatch):
    client, store, cfg = setup
    cfg.jobs_enabled=False
    monkeypatch.setattr(jobs,"_table_rows",lambda *a,**kw: pytest.fail("disabled jobs accessed storage"))
    assert client.get("/api/v1/jobs",headers=h("alice")).status_code == 404
    assert client.get("/api/v1/recruiter/jobs",headers=h("r1")).status_code == 404
    assert client.get("/api/v1/state"+Q,headers=h("r1")).status_code == 200


def test_disabling_ui_does_not_bypass_linked_round_guards(setup):
    client, store, cfg = setup
    jid = post(client).json()["id"]
    assert apply(client,jid).status_code == 200
    cfg.jobs_enabled = False
    row = dict(id=base("bob"),label="Candidate",taskId=TASK,identity={"realName":"Private"},
               rubricScore=80,evidenceStatus="verified",reviewerDecision={})
    with pytest.raises(HTTPException) as e:
        rounds.publish(store,TASK,row,cfg.proof_signing_secret,
                       validate=lambda state: jobs.require_application(store,TASK,base("bob"),state))
    assert e.value.status_code == 409
    assert client.post("/api/v1/recruiter/lock-scores"+Q,headers=h("r1")).status_code == 409
    assert client.get("/api/v1/jobs",headers=h("alice")).status_code == 404
    assert jobs.by_id(store,jid)["status"] == "open"
