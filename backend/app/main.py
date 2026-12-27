from collections import defaultdict, deque
from datetime import datetime, timezone
import time
from uuid import uuid4

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

from .auth import AuthUser, require_roles
from .config import Settings, get_settings
from .evaluator import compute_rubric_score, evaluate_fastapi_submission, evaluate_viva_answers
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

    @app.get("/api/v1/tasks/{task_id}")
    def get_task(task_id: str):
        task = active_store.get_task(task_id)
        if not task:
            raise HTTPException(status_code=404, detail=f"Task {task_id} not found")
        return task

    @app.get("/api/v1/viva/questions")
    def get_viva_questions():
        return VIVA_QUESTIONS

    @app.get("/api/v1/state")
    def get_workflow_state(
        _user: AuthUser = Depends(require_roles("candidate", "reviewer", "recruiter")),
    ):
        reveal_state = active_store.get_reveal_state()
        return {
            **reveal_state,
            "candidates": active_store.list_candidates(),
            "auditLog": active_store.list_audit_log(),
            "storeBackend": active_store.backend_name,
        }

    @app.get("/api/v1/candidates")
    def list_candidates(
        _user: AuthUser = Depends(require_roles("reviewer", "recruiter", "candidate")),
    ):
        return active_store.list_candidates()

    @app.post("/api/v1/submissions/run", response_model=SubmissionRunOut)
    def run_submission(
        payload: SubmissionRunRequest,
        request: Request,
        user: AuthUser = Depends(require_roles("candidate")),
    ) -> SubmissionRunOut:
        client_host = request.client.host if request.client else "unknown"
        _enforce_rate_limit(f"{user.id}:{client_host}")
        results = evaluate_fastapi_submission(payload.code)
        passed_count = sum(1 for item in results if item["passed"])
        flagged_pastes = payload.telemetryLogs.flaggedPastes
        report = {
            "taskId": payload.taskId,
            "candidateId": payload.candidateId,
            "submittedAt": _utc_now(),
            "passedCount": passed_count,
            "totalCount": len(results),
            "results": results,
            "trustSignal": "flagged" if flagged_pastes > 0 else "verified",
            "submissionId": f"SUB-{uuid4().hex[:6].upper()}",
            "code": payload.code,
            "telemetryLogs": payload.telemetryLogs.model_dump(),
        }
        active_store.save_submission(report)
        return SubmissionRunOut(**report)

    @app.post("/api/v1/viva/submit", response_model=VivaSubmitOut)
    def submit_viva(
        payload: VivaSubmitRequest,
        _user: AuthUser = Depends(require_roles("candidate")),
    ) -> VivaSubmitOut:
        redacted = {qid: redact_pii(text) for qid, text in payload.answers.items()}
        viva_score, defense_rating = evaluate_viva_answers(redacted)
        rubric_score = compute_rubric_score(
            payload.passedCount,
            payload.totalCount,
            viva_score,
        )
        evidence_status = "flagged" if payload.flaggedPastes > 0 else "verified"
        claims = {
            "sub": payload.candidateId,
            "taskId": payload.taskId,
            "testsPassed": payload.passedCount,
            "testsTotal": payload.totalCount,
            "rubricScore": rubric_score,
            "defenseRating": defense_rating,
            "evidenceStatus": evidence_status,
            "issuedAt": _utc_now(),
            "issuer": "beyondcampus.cryptora.dev",
        }
        proof = create_proof_token(claims, cfg.proof_signing_secret)
        if payload.submissionId:
            active_store.attach_proof_token(payload.submissionId, proof["token"])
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
        return ProofVerifyOut(**result)

    @app.post("/api/v1/candidates/publish-live")
    def publish_live_candidate(
        payload: PublishLiveRequest,
        _user: AuthUser = Depends(require_roles("candidate")),
    ):
        redacted = {qid: redact_pii(text) for qid, text in payload.answers.items()}
        rubric_score = compute_rubric_score(
            payload.passedCount,
            payload.totalCount,
            payload.vivaScore,
        )
        flagged_pastes = payload.telemetryLogs.flaggedPastes
        evidence_status = "flagged" if flagged_pastes > 0 else "verified"
        paste_events = payload.telemetryLogs.pasteEvents
        max_paste = max((int(e.get("chars", 0)) for e in paste_events), default=0)

        candidate = {
            "id": payload.candidateId,
            "label": "Candidate D (Live)",
            "taskId": payload.taskId,
            "testsPassed": payload.passedCount,
            "testsTotal": payload.totalCount,
            "rubricScore": rubric_score,
            "vivaSummary": " ".join(v for v in redacted.values() if v)
            or "Live workspace submission published for blind review.",
            "defenseRating": payload.defenseRating,
            "evidenceStatus": evidence_status,
            "telemetry": {
                "keystrokesTotal": payload.telemetryLogs.totalEdits,
                "pasteBursts": len(paste_events),
                "maxPasteLength": max_paste,
                "tabSwitches": payload.telemetryLogs.tabSwitches,
                "editCadence": [int(w.get("count", 0)) for w in payload.telemetryLogs.windowHistory],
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
                    "q": "Why did the original endpoint return HTTP 500 instead of 404?",
                    "a": redacted.get("vq-1", "No response recorded."),
                },
                {
                    "q": 'What happens if a user only has "refunded" invoices?',
                    "a": redacted.get("vq-2", "No response recorded."),
                },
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
                "realName": "Live Demo Candidate",
                "college": "Tier-3 District Engineering College",
                "collegeTier": "Unranked",
                "cgpa": "7.6 / 10",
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

    @app.post("/api/v1/demo/reset")
    def reset_demo(
        user: AuthUser = Depends(require_roles("reviewer", "recruiter", "candidate")),
    ):
        active_store.reset_demo()
        return get_workflow_state(user)

    return app


app = create_app()
