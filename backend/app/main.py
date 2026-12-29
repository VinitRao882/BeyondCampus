from collections import defaultdict, deque
from datetime import datetime, timezone
from hashlib import sha256
import time
from uuid import uuid4

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

from .ai_viva import evaluate_viva_with_gemini, generate_viva_questions_with_gemini
from .auth import AuthUser, require_roles
from .config import Settings, get_settings
from .evaluator import compute_rubric_score, evaluate_submission, evaluate_viva_answers
from .schemas import (
    CutoffUpdateRequest,
    HealthOut,
    ProofVerifyOut,
    ProofVerifyRequest,
    PublishLiveRequest,
    RevealConfirmRequest,
    ReviewerDecisionRequest,
    SubmissionRunOut,
    SubmissionRunRequest,
    TaskCreateRequest,
    UserRoleUpdateRequest,
    VivaSubmitOut,
    VivaSubmitRequest,
)
from .security import create_proof_token, redact_pii, verify_proof_token
from .seed import VIVA_QUESTIONS
from .store import LocalSqliteStore, SupabaseStore, create_store


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def create_app(
    settings: Settings | None = None,
    store: LocalSqliteStore | SupabaseStore | None = None,
) -> FastAPI:
    cfg = settings or get_settings()
    active_store = store or create_store(cfg)
    if cfg.app_env.lower() in {"production", "prod"} and (
        not cfg.auth_required or len(cfg.proof_signing_secret) < 32
        or cfg.proof_signing_secret == "dev-beyondcampus-secret-change-in-prod"
    ):
        raise RuntimeError("Production requires AUTH_REQUIRED=true and a unique 32+ character proof signing secret")

    def candidate_id(user: AuthUser) -> str:
        # Keep the original synthetic demo ID; real accounts are derived server-side.
        if user.id == "local-demo":
            return "BC-104"
        return "BC-" + sha256(user.id.encode()).hexdigest()[:24].upper()

    def owned_submission(submission_id: str, user: AuthUser) -> dict:
        report = active_store.get_submission(submission_id)
        if not report or report["candidateId"] != candidate_id(user):
            raise HTTPException(status_code=404, detail="Assessment submission not found")
        return report

    app = FastAPI(
        title="BeyondCampus API",
        version="0.1.0",
        description="FastAPI + Supabase backend for blind, skill-first evaluation (Team Cryptora).",
    )
    if settings is not None:
        app.dependency_overrides[get_settings] = lambda: cfg

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    submission_windows: dict[str, deque[float]] = defaultdict(deque)

    def _enforce_rate_limit(client_key: str) -> None:
        now = time.monotonic()
        bucket = submission_windows[client_key]
        while bucket and now - bucket[0] >= 60.0:
            bucket.popleft()
        if len(bucket) >= cfg.rate_limit_per_minute:
            raise HTTPException(
                status_code=429,
                detail="Rate limit exceeded — wait a minute before running tests again.",
            )
        bucket.append(now)

    @app.get("/api/v1/health", response_model=HealthOut)
    def health() -> HealthOut:
        return HealthOut(
            status="ok",
            store=active_store.backend_name,
            environment=cfg.app_env,
        )

    @app.get("/api/v1/auth/me")
    def get_current_user_info(
        user: AuthUser = Depends(require_roles("candidate", "reviewer", "recruiter")),
    ):
        return {"id": user.id, "email": user.email, "role": user.role}

    @app.get("/api/v1/tasks")
    def list_tasks():
        return active_store.list_tasks()

    @app.post("/api/v1/tasks", status_code=201)
    def create_task(
        payload: TaskCreateRequest,
        _user: AuthUser = Depends(require_roles("recruiter", "reviewer")),
    ):
        task = {
            "id": payload.id,
            "role": {"en": payload.role, "hi": payload.role},
            "title": {"en": payload.title, "hi": payload.title},
            "durationMinutes": payload.durationMinutes,
            "difficulty": {"en": payload.difficulty, "hi": payload.difficulty},
            "stack": payload.stack,
            "summary": {"en": payload.summary, "hi": payload.summary},
            "requirements": {"en": payload.requirements, "hi": payload.requirements},
            "hiddenTestsPreview": {"en": payload.hiddenTestsPreview, "hi": payload.hiddenTestsPreview},
            "starterCode": payload.starterCode,
            "solutionHint": {"en": payload.solutionHint, "hi": payload.solutionHint},
        }
        try:
            return active_store.create_task(task)
        except ValueError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc

    @app.get("/api/v1/tasks/{task_id}")
    def get_task(task_id: str):
        task = active_store.get_task(task_id)
        if not task:
            raise HTTPException(status_code=404, detail=f"Task {task_id} not found")
        return task

    @app.get("/api/v1/viva/questions")
    def get_viva_questions(
        submissionId: str | None = None,
        user: AuthUser = Depends(require_roles("candidate", "reviewer", "recruiter")),
    ):
        if submissionId:
            report = (
                owned_submission(submissionId, user)
                if user.role == "candidate"
                else active_store.get_submission(submissionId)
            )
            if report and cfg.gemini_api_key.strip():
                return generate_viva_questions_with_gemini(
                    report.get("code", ""),
                    report.get("results"),
                    report.get("telemetryLogs"),
                    cfg,
                )
        return VIVA_QUESTIONS

    def _scoped_candidates(user: AuthUser) -> list[dict]:
        all_candidates = active_store.list_candidates()
        if user.role == "candidate":
            own_id = candidate_id(user)
            return [c for c in all_candidates if c["id"] == own_id]
        return all_candidates

    @app.get("/api/v1/state")
    def get_workflow_state(
        user: AuthUser = Depends(require_roles("reviewer", "recruiter", "candidate")),
    ):
        reveal_state = active_store.get_reveal_state()
        return {
            **reveal_state,
            "candidates": _scoped_candidates(user),
            "auditLog": [] if user.role == "candidate" else active_store.list_audit_log(),
            "storeBackend": active_store.backend_name,
        }

    @app.get("/api/v1/candidates")
    def list_candidates(
        user: AuthUser = Depends(require_roles("reviewer", "recruiter")),
    ):
        return _scoped_candidates(user)

    @app.post("/api/v1/submissions/run", response_model=SubmissionRunOut)
    def run_submission(
        payload: SubmissionRunRequest,
        request: Request,
        user: AuthUser = Depends(require_roles("candidate")),
    ) -> SubmissionRunOut:
        client_host = request.client.host if request.client else "unknown"
        _enforce_rate_limit(f"{user.id}:{client_host}")
        custom_task = (
            None
            if payload.taskId in {"task-fastapi-001", "task-python-002", "task-sql-003"}
            else active_store.get_task(payload.taskId)
        )
        try:
            results = evaluate_submission(
                payload.code,
                payload.taskId,
                settings=cfg,
                custom_task=custom_task,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        passed_count = sum(1 for item in results if item["passed"])
        flagged_pastes = payload.telemetryLogs.flaggedPastes
        report = {
            "taskId": payload.taskId,
            "candidateId": candidate_id(user),
            "submittedAt": _utc_now(),
            "passedCount": passed_count,
            "totalCount": len(results),
            "results": results,
            "trustSignal": "flagged" if flagged_pastes > 0 else "verified",
            "submissionId": f"SUB-{uuid4().hex.upper()}",
            "code": payload.code,
            "telemetryLogs": payload.telemetryLogs.model_dump(),
        }
        active_store.save_submission(report)
        return SubmissionRunOut(**report)

    @app.post("/api/v1/viva/submit", response_model=VivaSubmitOut)
    def submit_viva(
        payload: VivaSubmitRequest,
        user: AuthUser = Depends(require_roles("candidate")),
    ) -> VivaSubmitOut:
        report = owned_submission(payload.submissionId, user)
        redacted = {qid: redact_pii(text) for qid, text in payload.answers.items()}
        ai_grade = evaluate_viva_with_gemini(report.get("code", ""), redacted, cfg)
        viva_score, defense_rating = ai_grade if ai_grade is not None else evaluate_viva_answers(redacted)
        rubric_score = compute_rubric_score(report["passedCount"], report["totalCount"], viva_score)
        claims = {
            "sub": report["candidateId"],
            "submissionId": report["submissionId"],
            "taskId": report["taskId"],
            "testsPassed": report["passedCount"],
            "testsTotal": report["totalCount"],
            "rubricScore": rubric_score,
            "defenseRating": defense_rating,
            "evidenceStatus": report["trustSignal"],
            "issuedAt": _utc_now(),
            "issuer": "beyondcampus.cryptora.dev",
        }
        proof = create_proof_token(claims, cfg.proof_signing_secret)
        if not active_store.attach_proof_token(payload.submissionId, proof["token"], {
            "redactedAnswers": redacted, "vivaScore": viva_score,
        }):
            raise HTTPException(status_code=409, detail="Assessment could not be saved")
        return VivaSubmitOut(
            vivaScore=viva_score,
            defenseRating=defense_rating,
            rubricScore=rubric_score,
            redactedAnswers=redacted,
            token=proof["token"],
            claims=proof["claims"],
        )

    @app.post("/api/v1/proof/verify", response_model=ProofVerifyOut)
    def verify_proof(payload: ProofVerifyRequest) -> ProofVerifyOut:
        result = verify_proof_token(payload.token, cfg.proof_signing_secret)
        if result.get("valid"):
            claims = result["claims"]
            submission_id = claims.get("submissionId")
            report = active_store.get_submission(submission_id) if submission_id else None
            if not report or report.get("proofToken") != payload.token.strip():
                return ProofVerifyOut(valid=False, reason="Credential was not issued for a current stored assessment")
        return ProofVerifyOut(**result)

    @app.post("/api/v1/candidates/publish-live")
    def publish_live_candidate(
        payload: PublishLiveRequest,
        user: AuthUser = Depends(require_roles("candidate")),
    ):
        report = owned_submission(payload.submissionId, user)
        proof_token = report.get("proofToken")
        viva = report.get("vivaResult")
        if not proof_token or not viva:
            raise HTTPException(status_code=409, detail="Complete the viva before publishing")
        proof = verify_proof_token(proof_token, cfg.proof_signing_secret)
        if not proof.get("valid") or proof["claims"].get("submissionId") != report["submissionId"]:
            raise HTTPException(status_code=409, detail="Invalid assessment proof")
        claims = proof["claims"]
        redacted = viva["redactedAnswers"]
        rubric_score = claims["rubricScore"]
        evidence_status = claims["evidenceStatus"]
        telemetry = report.get("telemetryLogs", {})
        paste_events = telemetry.get("pasteEvents", [])
        max_paste = max((int(e.get("chars", 0)) for e in paste_events), default=0)

        candidate = {
            "id": report["candidateId"],
            "label": "Candidate D (Live)" if report["candidateId"] == "BC-104" else f"Candidate {report['candidateId'][3:7]}",
            "taskId": report["taskId"],
            "testsPassed": report["passedCount"],
            "testsTotal": report["totalCount"],
            "rubricScore": rubric_score,
            "vivaSummary": " ".join(v for v in redacted.values() if v)
            or "Live workspace submission published for blind review.",
            "defenseRating": claims["defenseRating"],
            "evidenceStatus": evidence_status,
            "telemetry": {
                "keystrokesTotal": telemetry.get("totalEdits", 0),
                "pasteBursts": len(paste_events),
                "maxPasteLength": max_paste,
                "tabSwitches": telemetry.get("tabSwitches", 0),
                "editCadence": [int(w.get("count", 0)) for w in telemetry.get("windowHistory", [])],
                "flaggedEvents": [
                    {
                        "id": e.get("id", f"ev-{uuid4().hex[:6]}"),
                        "type": "paste_burst",
                        "chars": int(e.get("chars", 0)),
                        "timestamp": e.get("timestamp", _utc_now()),
                        "flagged": True,
                        "reason": f"Paste length ({e.get('chars', 0)} chars) exceeded 40-char threshold",
                    }
                    for e in paste_events
                    if e.get("flagged")
                ],
            },
            "vivaTranscript": [
                {
                    "q": q["prompt"]["en"],
                    "a": redacted.get(q["id"], "No response recorded."),
                }
                for q in VIVA_QUESTIONS
            ],
            "reviewerDecision": {
                "status": evidence_status,
                "note": (
                    "Auto-flagged for paste burst (>40 chars). Pending human review."
                    if evidence_status == "flagged"
                    else "Live submission passed telemetry checks. Ready for review."
                ),
                "reviewedAt": _utc_now(),
            },
            "resumeBaseline": "Not shortlisted",
            "blindShortlist": "Not shortlisted",
            "blindRank": 4,
            "shortlisted": False,
            "identity": {
                "realName": user.full_name or "Verified Candidate",
                "college": user.college or "Independent / Undisclosed",
                "collegeTier": "Unranked" if not user.college else "Verified Signup",
                "cgpa": "N/A",
            },
        }
        try:
            return active_store.upsert_live_candidate(candidate)
        except ValueError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc

    @app.patch("/api/v1/reviewer/candidates/{candidate_id}")
    def review_candidate(
        candidate_id: str,
        payload: ReviewerDecisionRequest,
        _user: AuthUser = Depends(require_roles("reviewer")),
    ):
        try:
            return active_store.update_reviewer_decision(candidate_id, payload.status, payload.note)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=f"Candidate {candidate_id} not found") from exc
        except ValueError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc

    @app.patch("/api/v1/recruiter/cutoff")
    def update_cutoff(
        payload: CutoffUpdateRequest,
        _user: AuthUser = Depends(require_roles("recruiter")),
    ):
        try:
            candidates = active_store.update_cutoff(payload.cutoff)
            return {"shortlistCutoff": payload.cutoff, "candidates": candidates}
        except ValueError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc

    @app.post("/api/v1/recruiter/lock-scores")
    def lock_scores(
        _user: AuthUser = Depends(require_roles("recruiter")),
    ):
        return active_store.lock_scores()

    @app.post("/api/v1/recruiter/reveal")
    def reveal_identities(
        payload: RevealConfirmRequest,
        _user: AuthUser = Depends(require_roles("recruiter")),
    ):
        try:
            state = active_store.reveal_identities(payload.reason)
            return {
                **state,
                "candidates": active_store.list_candidates(),
                "auditLog": active_store.list_audit_log(),
            }
        except ValueError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc

    @app.get("/api/v1/admin/users")
    def list_admin_users(
        _user: AuthUser = Depends(require_roles("reviewer")),
    ):
        if not hasattr(active_store, "list_users"):
            return []
        return active_store.list_users()

    @app.post("/api/v1/admin/users/role")
    def update_user_role(
        payload: UserRoleUpdateRequest,
        _user: AuthUser = Depends(require_roles("reviewer")),
    ):
        if hasattr(active_store, "resolve_user_id"):
            try:
                resolved_uid = active_store.resolve_user_id(payload.userId)
            except KeyError as exc:
                raise HTTPException(status_code=404, detail=f"User {payload.userId} not found") from exc
        else:
            resolved_uid = payload.userId

        derived_cid = "BC-" + sha256(resolved_uid.encode()).hexdigest()[:24].upper()
        if payload.role in {"recruiter", "reviewer"} and active_store.has_candidate_activity(derived_cid):
            raise HTTPException(
                status_code=403,
                detail="Accounts with candidate assessment activity cannot be promoted to Recruiter or Admin",
            )
        if not hasattr(active_store, "set_user_role"):
            raise HTTPException(status_code=501, detail="User role provisioning requires Supabase store")
        try:
            return active_store.set_user_role(resolved_uid, payload.role)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=f"User profile {resolved_uid} not found") from exc

    @app.post("/api/v1/demo/reset")
    def reset_demo(
        user: AuthUser = Depends(require_roles("reviewer")),
    ):
        if cfg.app_env.lower() in {"production", "prod"}:
            raise HTTPException(status_code=403, detail="Demo reset is disabled in production")
        active_store.reset_demo()
        return get_workflow_state(user)

    return app


app = create_app()
