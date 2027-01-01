from collections import defaultdict, deque
from datetime import datetime, timezone
from hashlib import sha256
import time
import httpx
from uuid import uuid4

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .ai_viva import (
    evaluate_viva_with_gemini,
    generate_problem_twin_task,
    generate_viva_questions_with_gemini,
)
from .remote_runner import EvaluatorUnavailable, grade_stdout
from .auth import AuthUser, require_roles, bearer_scheme
from .config import Settings, get_settings
from .evaluator import (
    compute_rubric_score,
    evaluate_submission,
    evaluate_twist,
    evaluate_viva_answers,
    get_twist_spec,
)
from .schemas import (
    CandidateProfileRequest,
    CutoffUpdateRequest,
    HealthOut,
    InterviewInviteRequest,
    InterviewResponseRequest,
    ProblemTwinRequest,
    ProofVerifyOut,
    ProofVerifyRequest,
    PublishLiveRequest,
    RecruiterProfileRequest,
    RevealConfirmRequest,
    ReviewerDecisionRequest,
    SubmissionRunOut,
    SubmissionRunRequest,
    TaskCreateRequest,
    TwistRunOut,
    UserRoleUpdateRequest,
    VivaSubmitOut,
    VivaSubmitRequest,
)
from .security import create_proof_token, redact_pii, verify_proof_token, person_identifiers
from .seed import VIVA_QUESTIONS
from .teachback import register_teachback, digest
from .store import LocalSqliteStore, SupabaseStore, create_store
from . import rounds, jobs


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def create_app(
    settings: Settings | None = None,
    store: LocalSqliteStore | SupabaseStore | None = None,
) -> FastAPI:
    cfg = settings or get_settings()
    if cfg.app_env.lower() in {"production", "prod"} and (
        not cfg.auth_required or len(cfg.proof_signing_secret) < 32
        or cfg.proof_signing_secret == "dev-beyondcampus-secret-change-in-prod"
    ):
        raise RuntimeError("Production requires AUTH_REQUIRED=true and a unique 32+ character proof signing secret")

    if cfg.production and (not cfg.supabase_enabled or not cfg.remote_configured or not cfg.gemini_api_key.strip() or cfg.allow_local_python_exec):
        raise RuntimeError("Production requires Supabase, an isolated execution provider and Gemini; local code execution must be disabled")
    active_store = store or create_store(cfg)

    def candidate_id(user: AuthUser) -> str:
        # Keep the original synthetic demo ID; real accounts are derived server-side.
        if user.id == "local-demo":
            return "BC-104"
        return "BC-" + sha256(user.id.encode()).hexdigest()[:24].upper()

    def candidate_identifiers(user):
        profile = active_store.get_candidate_profile(user.id)
        return [*person_identifiers(user.full_name, profile.get("fullName")),
                user.college, user.email, profile.get("college"), profile.get("portfolioUrl")]

    def owned_submission(submission_id: str, user: AuthUser) -> dict:
        report = active_store.get_submission(submission_id)
        if not report or report["candidateId"] != candidate_id(user):
            raise HTTPException(status_code=404, detail="Assessment submission not found")
        return report

    app = FastAPI(
        title=f"{cfg.brand_name} API",
        version="0.1.0",
        description=f"FastAPI + Supabase backend for {cfg.brand_name} blind skill evaluation.",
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

    @app.middleware("http")
    async def private_workflow_cache(request: Request, call_next):
        response = await call_next(request)
        if request.url.path.startswith("/api/v1/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.exception_handler(httpx.TransportError)
    async def handle_transport_error(_request: Request, _exc: httpx.TransportError):
        # Handled inside CORS middleware so the browser receives a usable response.
        # Do not expose upstream URLs, API keys, or connection details.
        return JSONResponse(
            status_code=503,
            content={"detail": "The backend could not complete the request. Please retry in a moment."},
            headers={"Retry-After": "2"},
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

    register_teachback(app, cfg, active_store, owned_submission, _enforce_rate_limit)
    jobs.register_jobs(app, cfg, active_store, candidate_id)

    @app.get("/api/v1/health", response_model=HealthOut)
    def health() -> HealthOut:
        return HealthOut(
            status="ok",
            store=active_store.backend_name,
            environment=cfg.app_env,
            judge0={"configured": cfg.remote_configured, "provider": cfg.remote_engine, "mode": "remote" if cfg.remote_configured else "local-dev" if cfg.allow_local_python_exec else "disabled"},
            ai={"configured": bool(cfg.gemini_api_key), "provider":"gemini"},
        )

    @app.get("/api/v1/auth/me")
    def get_current_user_info(
        user: AuthUser = Depends(require_roles("candidate", "reviewer", "recruiter")),
    ):
        return {"id": user.id, "email": user.email, "role": user.role, "candidateId": candidate_id(user) if user.role == "candidate" else None}

    @app.get("/api/v1/candidate/profile")
    def get_candidate_profile(
        user: AuthUser = Depends(require_roles("candidate")),
    ):
        saved = active_store.get_candidate_profile(user.id)
        return {
            "candidateId": candidate_id(user),
            "email": user.email or "",
            "fullName": saved.get("fullName") or user.full_name or "",
            "college": saved.get("college") or user.college or "",
            "degree": saved.get("degree") or "",
            "graduationYear": saved.get("graduationYear") or "",
            "cgpa": saved.get("cgpa") or "",
            "city": saved.get("city") or "",
            "skills": saved.get("skills") or [],
            "portfolioUrl": saved.get("portfolioUrl") or "",
            "updatedAt": saved.get("updatedAt") or None,
        }

    @app.put("/api/v1/candidate/profile")
    def update_candidate_profile(
        payload: CandidateProfileRequest,
        user: AuthUser = Depends(require_roles("candidate")),
    ):
        clean_skills = [s.strip()[:40] for s in payload.skills if s.strip()][:20]
        clean_url = payload.portfolioUrl.strip()
        if clean_url and not (clean_url.startswith("https://") or clean_url.startswith("http://")):
            raise HTTPException(status_code=422, detail="Portfolio URL must start with https:// or http://")
        saved = active_store.upsert_candidate_profile(
            user.id,
            {
                "fullName": payload.fullName.strip(),
                "college": payload.college.strip(),
                "degree": payload.degree.strip(),
                "graduationYear": payload.graduationYear.strip(),
                "cgpa": payload.cgpa.strip(),
                "city": payload.city.strip(),
                "skills": clean_skills,
                "portfolioUrl": clean_url,
            },
        )
        return {
            "candidateId": candidate_id(user),
            "email": user.email or "",
            **saved,
        }

    def _recruiter_public_info(user: AuthUser, saved: dict) -> dict:
        return {
            "recruiterUserId": user.id,
            "companyName": saved.get("organization") or "Verified Hiring Partner",
            "recruiterName": saved.get("fullName") or user.full_name or "Hiring Lead",
            "recruiterTitle": saved.get("title") or "Technical Recruiter",
            "industry": saved.get("industry") or "Software Engineering",
            "city": saved.get("city") or "",
            "companySize": saved.get("companySize") or "",
            "website": saved.get("website") or "",
            "aboutCompany": saved.get("aboutCompany") or "",
        }

    @app.get("/api/v1/recruiter/profile")
    def get_recruiter_profile(
        user: AuthUser = Depends(require_roles("recruiter")),
    ):
        saved = active_store.get_candidate_profile(user.id)
        return {
            "recruiterId": f"REC-{user.id[:6].upper()}",
            "email": user.email or "",
            "fullName": saved.get("fullName") or user.full_name or "",
            "title": saved.get("title") or "",
            "organization": saved.get("organization") or "",
            "industry": saved.get("industry") or "",
            "city": saved.get("city") or "",
            "companySize": saved.get("companySize") or "",
            "website": saved.get("website") or "",
            "aboutCompany": saved.get("aboutCompany") or "",
            "focusSkills": saved.get("focusSkills") or [],
            "updatedAt": saved.get("updatedAt") or None,
        }

    @app.put("/api/v1/recruiter/profile")
    def update_recruiter_profile(
        payload: RecruiterProfileRequest,
        user: AuthUser = Depends(require_roles("recruiter")),
    ):
        clean_skills = [s.strip()[:40] for s in payload.focusSkills if s.strip()][:20]
        clean_website = payload.website.strip()
        if clean_website and not (clean_website.startswith("https://") or clean_website.startswith("http://")):
            raise HTTPException(status_code=422, detail="Company website URL must start with https:// or http://")
        saved = active_store.upsert_candidate_profile(
            user.id,
            {
                "fullName": payload.fullName.strip(),
                "title": payload.title.strip(),
                "organization": payload.organization.strip(),
                "industry": payload.industry.strip(),
                "city": payload.city.strip(),
                "companySize": payload.companySize.strip(),
                "website": clean_website,
                "aboutCompany": payload.aboutCompany.strip(),
                "focusSkills": clean_skills,
            },
        )
        if hasattr(active_store, "update_tasks_recruiter_info"):
            active_store.update_tasks_recruiter_info(user.id, _recruiter_public_info(user, saved))
        return {
            "recruiterId": f"REC-{user.id[:6].upper()}",
            "email": user.email or "",
            **saved,
        }

    def public_task(task):
        result = {k: v for k, v in task.items() if k != "hiddenCases"}
        # Ownership metadata is internal; only company information is public.
        if isinstance(result.get("recruiterInfo"), dict):
            result["recruiterInfo"] = {k: v for k, v in result["recruiterInfo"].items() if k != "recruiterUserId"}
        return result

    @app.get("/api/v1/tasks")
    def list_tasks():
        return [public_task(t) for t in active_store.list_tasks() if not t.get("jobOnly")]

    @app.post("/api/v1/tasks", status_code=201)
    def create_task(
        payload: TaskCreateRequest,
        _user: AuthUser = Depends(require_roles("recruiter", "reviewer")),
    ):
        if payload.id == rounds.LEGACY:
            raise HTTPException(422, "Reserved assessment identifier")
        if payload.jobOnly and (_user.role != "recruiter" or not cfg.jobs_enabled):
            raise HTTPException(403, "Private job assessment drafts require enabled recruiter jobs")
        saved_rec = active_store.get_candidate_profile(_user.id) if _user.role == "recruiter" else {}
        recruiter_info = _recruiter_public_info(_user, saved_rec) if _user.role == "recruiter" else {
            "companyName": cfg.brand_name,
            "recruiterName": _user.full_name or "Assessment Admin",
            "recruiterTitle": "Platform Reviewer",
            "industry": "Technical Assessment",
            "city": "",
            "companySize": "",
            "website": "",
            "aboutCompany": "",
        }
        clean_stack = [s.strip()[:40] for s in (payload.stack or ["Python 3.11"]) if s.strip()][:15]
        task = {
            "id": payload.id,
            "jobOnly": payload.jobOnly,
            "role": {"en": payload.role, "hi": payload.role},
            "title": {"en": payload.title, "hi": payload.title},
            "durationMinutes": payload.durationMinutes,
            "difficulty": {"en": payload.difficulty, "hi": payload.difficulty},
            "stack": clean_stack or ["Python 3.11"],
            "summary": {"en": payload.summary, "hi": payload.summary},
            "requirements": {"en": payload.requirements, "hi": payload.requirements},
            "hiddenTestsPreview": {"en": payload.hiddenTestsPreview, "hi": payload.hiddenTestsPreview},
            "starterCode": payload.starterCode,
            "solutionHint": {"en": payload.solutionHint, "hi": payload.solutionHint},
            "hiddenCases": [c.model_dump() for c in payload.hiddenCases],
            "recruiterInfo": recruiter_info,
        }
        try:
            if not payload.hiddenCases:
                raise HTTPException(status_code=422, detail="Provide at least one hidden stdin/output test case")
            return public_task(active_store.create_task(task))
        except ValueError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc

    @app.get("/api/v1/tasks/{task_id}")
    def get_task(task_id: str, credentials=Depends(bearer_scheme)):
        task = active_store.get_task(task_id)
        if not task:
            raise HTTPException(status_code=404, detail=f"Task {task_id} not found")
        if task.get("jobOnly"):
            state = rounds.read_round(active_store, task_id)[1]
            if not state.get("jobId"):
                raise HTTPException(404, "Task not found")
            user = require_roles("candidate")(credentials, cfg)
            jobs.require_application(active_store, task_id, candidate_id(user), state,
                                     message="Apply to this job before starting its assessment")
        return public_task(task)

    @app.post("/api/v1/tasks/problem-twin")
    def generate_problem_twin(
        payload: ProblemTwinRequest,
        _user: AuthUser = Depends(require_roles("recruiter", "reviewer")),
    ):
        return generate_problem_twin_task(
            raw_problem=payload.rawProblem,
            company_terms=payload.companyTerms,
            target_role=payload.targetRole,
            duration_minutes=payload.durationMinutes,
            cfg=cfg,
        )

    @app.get("/api/v1/tasks/{task_id}/twist")
    def get_task_twist(task_id: str, credentials=Depends(bearer_scheme)):
        task = active_store.get_task(task_id)
        if not task:
            raise HTTPException(status_code=404, detail=f"Task {task_id} not found")
        if task.get("jobOnly"):
            get_task(task_id, credentials)
        return get_twist_spec(task_id)

    @app.post("/api/v1/submissions/twist", response_model=TwistRunOut)
    def run_submission_twist(
        payload: SubmissionRunRequest,
        request: Request,
        user: AuthUser = Depends(require_roles("candidate")),
    ) -> TwistRunOut:
        client_host = request.client.host if request.client else "unknown"
        _enforce_rate_limit(f"twist:{user.id}:{client_host}")
        task = active_store.get_task(payload.taskId)
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")
        jobs.authorize_attempt(active_store, task, candidate_id(user))
        spec = get_twist_spec(payload.taskId)
        try:
            results = evaluate_twist(
                payload.code,
                payload.taskId,
                settings=cfg,
                hidden_cases=task.get("hiddenCases"),
            )
            engine = cfg.remote_engine if cfg.remote_configured else "local-twist"
        except EvaluatorUnavailable as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        passed_count = sum(1 for item in results if item["passed"])
        return TwistRunOut(
            taskId=payload.taskId,
            twistTitle=spec["twistTitle"],
            twistPrompt=spec["twistPrompt"],
            passedCount=passed_count,
            totalCount=len(results),
            results=results,
            engine=engine,
            evaluatedAt=_utc_now(),
        )

    def questions_for(report, user):
        if report.get("questions"):
            return report["questions"]
        identifiers = candidate_identifiers(user)
        generated = generate_viva_questions_with_gemini(redact_pii(report.get("code",""), identifiers), report.get("results"), report.get("telemetryLogs"), cfg)
        if generated:
            questions = [{**q, "prompt": {lang: redact_pii(text, identifiers) for lang, text in q["prompt"].items()}} for q in generated]
            engine = "gemini"
        elif cfg.production or cfg.gemini_api_key:
            raise HTTPException(status_code=503, detail="Gemini questions unavailable; retry later")
        else:
            questions = [{"id":q["id"], "prompt":q["prompt"]} for q in VIVA_QUESTIONS] if report["taskId"] == "task-fastapi-001" else [
                {"id":"vq-1", "prompt":{"en":"Explain how your solution works and its complexity.", "hi":"अपने समाधान और उसकी जटिलता समझाएँ।"}},
                {"id":"vq-2", "prompt":{"en":"Explain an edge case and how your code handles it.", "hi":"एक एज केस और उसका समाधान समझाएँ।"}}]
            engine = "local-fallback"
        data = {"engine":engine,"questions":questions}
        saved = active_store.save_questions(report["submissionId"], data)
        if not saved:
            raise HTTPException(status_code=409, detail="Assessment no longer available")
        return saved

    @app.get("/api/v1/viva/questions")
    def get_viva_questions(submissionId: str, user: AuthUser = Depends(require_roles("candidate"))):
        return questions_for(owned_submission(submissionId, user), user)

    def _scoped_candidates(user: AuthUser) -> list[dict]:
        all_candidates = active_store.list_candidates()
        if user.role == "candidate":
            own_id = candidate_id(user)
            return [{**c, "identity": None} for c in all_candidates if c["id"] == own_id]
        if user.role != "recruiter":
            return [rounds.blind_projection(c) for c in all_candidates]
        # Historical seed identities are fictional. Never disclose legacy live
        # candidate identities via the old round-wide flag.
        result = []
        for c in all_candidates:
            projected = rounds.blind_projection(c)
            if c["id"] in {"BC-101", "BC-102", "BC-103"}:
                projected["identity"] = c["identity"]
            elif user.id != "local-demo":
                projected["id"] = rounds.alias(cfg.proof_signing_secret, rounds.LEGACY, c["id"])
                projected["label"] = "Candidate " + projected["id"][3:11]
            result.append(projected)
        return result

    @app.get("/api/v1/rounds")
    def list_rounds(user: AuthUser = Depends(require_roles("reviewer", "recruiter"))):
        return [{"id": t["id"], "title": t["title"]} for t in active_store.list_tasks()
                if (not t.get("jobOnly") or rounds.read_round(active_store, t["id"])[1].get("jobId"))
                and (user.role != "recruiter" or not (t.get("recruiterInfo") or {}).get("recruiterUserId")
                or t["recruiterInfo"]["recruiterUserId"] == user.id)]

    def scoped_round(round_id, user):
        task = rounds.require_round(active_store, round_id, user)
        return {**rounds.view(rounds.read_round(active_store, round_id)[1], user,
                           candidate_id(user) if user.role == "candidate" else None),
                "canManageScores": rounds.can_manage_scores(task, user)}

    def change_round(round_id, user, change):
        task = rounds.require_round(active_store, round_id, user)
        return {**rounds.view(rounds.mutate_round(active_store, round_id, change), user),
                "canManageScores": rounds.can_manage_scores(task, user)}

    @app.get("/api/v1/state")
    def get_workflow_state(
        roundId: str | None = None,
        user: AuthUser = Depends(require_roles("reviewer", "recruiter", "candidate")),
    ):
        if roundId and roundId != rounds.LEGACY:
            return {**scoped_round(roundId, user), "storeBackend": active_store.backend_name}
        reveal_state = active_store.get_reveal_state()
        return {
            **reveal_state,
            "candidates": _scoped_candidates(user),
            "auditLog": [] if user.role == "candidate" or (user.role == "recruiter" and user.id != "local-demo") else active_store.list_audit_log(),
            "storeBackend": active_store.backend_name,
        }

    @app.get("/api/v1/candidates")
    def list_candidates(
        roundId: str | None = None,
        user: AuthUser = Depends(require_roles("reviewer", "recruiter", "candidate")),
    ):
        if roundId and roundId != rounds.LEGACY:
            return scoped_round(roundId, user)["candidates"]
        return _scoped_candidates(user)

    @app.post("/api/v1/submissions/run", response_model=SubmissionRunOut)
    def run_submission(
        payload: SubmissionRunRequest,
        request: Request,
        user: AuthUser = Depends(require_roles("candidate")),
    ) -> SubmissionRunOut:
        client_host = request.client.host if request.client else "unknown"
        _enforce_rate_limit(f"{user.id}:{client_host}")
        task = active_store.get_task(payload.taskId)
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")
        jobs.authorize_attempt(active_store, task, candidate_id(user))
        try:
            if task.get("hiddenCases"):
                if len(payload.code) > 16000:
                    raise ValueError("Submission too long")
                results = grade_stdout(payload.code, task["hiddenCases"], cfg)
                engine = cfg.remote_engine
            else:
                results = evaluate_submission(payload.code, payload.taskId, settings=cfg)
                engine = cfg.remote_engine if cfg.remote_configured else "local-python"
        except EvaluatorUnavailable as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        passed_count = sum(1 for item in results if item["passed"])
        flagged_pastes = max(payload.telemetryLogs.flaggedPastes, sum(1 for event in payload.telemetryLogs.pasteEvents if event.get("flagged") or (isinstance(event.get("chars"), (int, float)) and event["chars"] > cfg.paste_flag_threshold)))
        report = {
            "taskId": payload.taskId,
            "candidateId": candidate_id(user),
            "submittedAt": _utc_now(),
            "passedCount": passed_count,
            "codingScore": round(passed_count * 100 / len(results)) if results else 0,
            "engine": engine,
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
        if report.get("proofToken") and report.get("vivaResult"):
            existing = verify_proof_token(report["proofToken"], cfg.proof_signing_secret)
            if existing.get("valid"):
                saved = report["vivaResult"]
                return VivaSubmitOut(vivaScore=saved["vivaScore"], defenseRating=existing["claims"]["defenseRating"],
                    rubricScore=existing["claims"]["rubricScore"], redactedAnswers=saved["redactedAnswers"],
                    token=report["proofToken"], claims=existing["claims"], engine=saved.get("engine", "server-rubric"))
        question_data = questions_for(report, user)
        questions = question_data["questions"]
        redacted = {q["id"]: redact_pii(payload.answers.get(q["id"], "")[:6000], candidate_identifiers(user)) for q in questions}
        if cfg.production and any(not answer.strip() for answer in redacted.values()):
            raise HTTPException(status_code=422, detail="Answer each viva question before submitting")
        if cfg.production and question_data["engine"] != "gemini":
            raise HTTPException(status_code=409, detail="Run a fresh assessment to obtain Gemini questions")
        grade = evaluate_viva_with_gemini(redact_pii(report.get("code",""), candidate_identifiers(user)), redacted, cfg, questions)
        if grade is not None:
            viva_score, defense_rating = grade
            engine = "gemini"
        elif cfg.production or cfg.gemini_api_key:
            raise HTTPException(status_code=503, detail="Gemini grading unavailable; retry later")
        else:
            viva_score, defense_rating = evaluate_viva_answers(redacted) if report["taskId"] == "task-fastapi-001" else (0, "Needs clarification")
            engine = "server-rubric"
        if cfg.production and report.get("engine") not in {"judge0", "vercel-sandbox"}:
            raise HTTPException(status_code=409, detail="Run a new isolated assessment before obtaining a live credential")
        rubric_score = compute_rubric_score(report["passedCount"], report["totalCount"], viva_score)
        claims = {
            "sub": report["candidateId"],
            "submissionId": report["submissionId"],
            "taskId": report["taskId"],
            "testsPassed": report["passedCount"],
            "testsTotal": report["totalCount"],
            "rubricScore": rubric_score,
            "codingScore": round(report["passedCount"] * 100 / report["totalCount"]) if report["totalCount"] else 0,
            "defenseScore": round(viva_score * 100 / 30),
            "defenseRating": defense_rating,
            "evidenceStatus": report["trustSignal"],
            "issuedAt": _utc_now(),
            "issuer": cfg.proof_issuer,
            "codingEngine": report.get("engine") or "unknown",
            "vivaEngine": engine,
            "environment": cfg.app_env,
        }
        proof = create_proof_token(claims, cfg.proof_signing_secret)
        if not active_store.attach_proof_token(payload.submissionId, proof["token"], {
            "redactedAnswers": redacted, "vivaScore": viva_score, "questions": questions, "engine": engine,
        }):
            raise HTTPException(status_code=409, detail="Assessment could not be saved")
        return VivaSubmitOut(
            engine=engine,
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
        if result.get("valid") and cfg.production and (result["claims"].get("codingEngine") not in {"judge0", "vercel-sandbox"} or result["claims"].get("vivaEngine") != "gemini" or result["claims"].get("environment") not in {"production","prod"}):
            return ProofVerifyOut(valid=False, reason="Development credential is not valid in production")
        return ProofVerifyOut(**result)

    @app.post("/api/v1/candidates/publish-live")
    def publish_live_candidate(
        payload: PublishLiveRequest,
        roundId: str | None = None,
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
        if cfg.production and (claims.get("codingEngine") not in {"judge0", "vercel-sandbox"} or claims.get("vivaEngine") != "gemini" or claims.get("environment") not in {"production","prod"}):
            raise HTTPException(status_code=409, detail="A production assessment is required")
        redacted = viva["redactedAnswers"]
        rubric_score = claims["rubricScore"]
        evidence_status = claims["evidenceStatus"]
        telemetry = report.get("telemetryLogs", {})
        paste_events = telemetry.get("pasteEvents", [])
        def count(value):
            return max(0, int(value)) if isinstance(value,(int,float)) and value == value and abs(value) < 1e9 else 0
        max_paste = max((count(e.get("chars")) for e in paste_events), default=0)

        saved_profile = active_store.get_candidate_profile(user.id)
        profile_name = saved_profile.get("fullName") or user.full_name or "Verified Candidate"
        profile_college = saved_profile.get("college") or user.college or "Independent / Undisclosed"

        candidate = {
            "id": report["candidateId"],
            "label": f"Candidate {report['candidateId'][3:7]}" + (" · Dev evaluation" if claims.get("codingEngine") not in {"judge0", "vercel-sandbox"} or claims.get("vivaEngine") != "gemini" else (" · Vercel Sandbox + Gemini" if claims.get("codingEngine") == "vercel-sandbox" else " · Judge0 + Gemini")),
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
                "editCadence": [count(w.get("count")) for w in telemetry.get("windowHistory", [])],
                "flaggedEvents": [
                    {
                        "id": f"ev-{uuid4().hex[:6]}",
                        "type": "paste_burst",
                        "chars": count(e.get("chars")),
                        "timestamp": _utc_now(),
                        "flagged": True,
                        "reason": f"Paste length ({count(e.get('chars'))} chars) exceeded review threshold",
                    }
                    for e in paste_events
                    if e.get("flagged") or count(e.get("chars")) > cfg.paste_flag_threshold
                ],
            },
            "vivaTranscript": [{"q": q["prompt"]["en"], "a":redacted.get(q["id"], "")}
                               for q in viva.get("questions", VIVA_QUESTIONS)],
            "reviewerDecision": {
                "assessmentSubmissionId": report["submissionId"],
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
                "realName": profile_name,
                "college": profile_college,
                "collegeTier": saved_profile.get("degree") or ("Unranked" if not (saved_profile.get("college") or user.college) else "Verified Profile"),
                "cgpa": saved_profile.get("cgpa") or "Not provided",
                "graduationYear": saved_profile.get("graduationYear") or "",
                "city": saved_profile.get("city") or "",
                "skills": saved_profile.get("skills") or [],
                "portfolioUrl": saved_profile.get("portfolioUrl") or "",
            },
        }
        if cfg.teachback_enabled:
            teachback = active_store.get_teachback(report["submissionId"])
            if teachback and teachback["complete"] and teachback["baseDigest"] == digest(proof_token):
                candidate["reviewerDecision"]["teachbackSubmissionId"] = report["submissionId"]
                candidate["reviewerDecision"]["teachbackScore"] = teachback["score"]
        if report["taskId"] == rounds.LEGACY:
            raise HTTPException(409, "Reserved assessment identifier")
        if roundId or cfg.production or rounds.read_round(active_store, report["taskId"])[1].get("jobId"):
            if roundId and roundId != report["taskId"]:
                raise HTTPException(409, "Assessment does not match review round")
            rounds.require_round(active_store, report["taskId"], user)
            return rounds.publish(active_store, report["taskId"], candidate, cfg.proof_signing_secret,
                                  validate=lambda state: jobs.require_application(active_store, report["taskId"], candidate_id(user), state))
        try:
            return {**active_store.upsert_live_candidate(candidate), "identity": None}
        except ValueError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc

    @app.patch("/api/v1/reviewer/candidates/{candidate_id}")
    def review_candidate(
        candidate_id: str,
        payload: ReviewerDecisionRequest,
        roundId: str | None = None,
        _user: AuthUser = Depends(require_roles("reviewer")),
    ):
        if roundId and roundId != rounds.LEGACY:
            state = change_round(roundId, _user, lambda st: rounds.review(st, candidate_id, payload.status, payload.note))
            return next(c for c in state["candidates"] if c["id"] == candidate_id)
        if cfg.production:
            raise HTTPException(409, "Historical cohort is read-only")
        try:
            return {**active_store.update_reviewer_decision(candidate_id, payload.status, payload.note), "identity": None}
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=f"Candidate {candidate_id} not found") from exc
        except ValueError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc

    @app.patch("/api/v1/recruiter/cutoff")
    def update_cutoff(
        payload: CutoffUpdateRequest,
        roundId: str | None = None,
        _user: AuthUser = Depends(require_roles("recruiter", "reviewer")),
    ):
        if roundId and roundId != rounds.LEGACY:
            rounds.require_score_manager(rounds.require_round(active_store, roundId, _user), _user)
            return change_round(roundId, _user, lambda st: rounds.cutoff(st, payload.cutoff))
        if _user.role != "recruiter":
            raise HTTPException(403, "Historical demo controls require recruiter access")
        if cfg.production:
            raise HTTPException(409, "Historical cohort is read-only")
        try:
            active_store.update_cutoff(payload.cutoff)
            return {"shortlistCutoff": payload.cutoff, "candidates": _scoped_candidates(_user)}
        except ValueError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc

    @app.post("/api/v1/recruiter/lock-scores")
    def lock_scores(
        roundId: str | None = None,
        _user: AuthUser = Depends(require_roles("recruiter", "reviewer")),
    ):
        if roundId and roundId != rounds.LEGACY:
            rounds.require_score_manager(rounds.require_round(active_store, roundId, _user), _user)
            def lock_job_round(state):
                jobs.require_closed_for_lock(active_store, roundId, state)
                rounds.lock(state)
            return change_round(roundId, _user, lock_job_round)
        if _user.role != "recruiter":
            raise HTTPException(403, "Historical demo controls require recruiter access")
        if cfg.production:
            raise HTTPException(409, "Historical cohort is read-only")
        return active_store.lock_scores()

    @app.post("/api/v1/recruiter/reveal")
    def reveal_identities(
        payload: RevealConfirmRequest,
        roundId: str | None = None,
        _user: AuthUser = Depends(require_roles("recruiter")),
    ):
        if roundId and roundId != rounds.LEGACY:
            return change_round(roundId, _user, lambda st: rounds.reveal(st, _user.id, payload.reason))
        if cfg.production:
            raise HTTPException(409, "Historical cohort is read-only")
        try:
            state = active_store.reveal_identities(payload.reason)
            return {
                **state,
                "candidates": _scoped_candidates(_user),
                "auditLog": active_store.list_audit_log() if _user.id == "local-demo" else [],
            }
        except ValueError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc

    @app.post("/api/v1/recruiter/relock")
    def relock_identities(roundId: str | None = None, _user: AuthUser = Depends(require_roles("recruiter"))):
        if roundId and roundId != rounds.LEGACY:
            return change_round(roundId, _user, lambda st: rounds.relock(st, _user.id))
        if cfg.production:
            raise HTTPException(409, "Historical cohort is read-only")
        state = active_store.relock_identities()
        return {**state, "candidates": _scoped_candidates(_user), "auditLog": active_store.list_audit_log() if _user.id == "local-demo" else []}

    @app.post("/api/v1/recruiter/invitations")
    def send_invitation(payload: InterviewInviteRequest, roundId: str,
                        user: AuthUser = Depends(require_roles("recruiter"))):
        task = rounds.require_round(active_store, roundId, user)
        saved = active_store.get_candidate_profile(user.id)
        recruiter_info = {"recruiterName": saved.get("fullName") or user.full_name or "Recruiter",
                          "companyName": saved.get("organization") or "Company not specified"}
        return change_round(roundId, user, lambda st: rounds.invite_candidate(
            st, roundId, task, user, payload.candidateId, recruiter_info))

    @app.get("/api/v1/candidate/invitations")
    def get_invitations(user: AuthUser = Depends(require_roles("candidate"))):
        return JSONResponse(rounds.candidate_invitations(active_store, candidate_id(user)),
                            headers={"Cache-Control": "no-store"})

    @app.post("/api/v1/candidate/invitations/{invite_id}/respond")
    def answer_invitation(invite_id: str, roundId: str, payload: InterviewResponseRequest,
                          user: AuthUser = Depends(require_roles("candidate"))):
        rounds.require_round(active_store, roundId, user)
        state = rounds.mutate_round(active_store, roundId, lambda st: rounds.respond_invitation(
            st, invite_id, candidate_id(user), payload.decision))
        return JSONResponse(rounds.public_invitation(state["invitations"][invite_id]),
                            headers={"Cache-Control": "no-store"})

    @app.get("/api/v1/admin/users")
    def list_admin_users(_user: AuthUser = Depends(require_roles("reviewer"))):
        if not hasattr(active_store, "list_users"):
            raise HTTPException(status_code=501, detail="User role provisioning requires Supabase store")
        return active_store.list_users()

    @app.post("/api/v1/admin/users/role")
    def update_user_role(
        payload: UserRoleUpdateRequest,
        _user: AuthUser = Depends(require_roles("reviewer")),
    ):
        try:
            user_id = active_store.resolve_user_id(payload.userId) if hasattr(active_store, "resolve_user_id") else payload.userId
        except KeyError as exc:
            raise HTTPException(status_code=404, detail="Verified user not found") from exc
        if user_id == _user.id:
            raise HTTPException(status_code=403, detail="You cannot change your own role")
        derived_cid = "BC-" + sha256(user_id.encode()).hexdigest()[:24].upper()
        if active_store.has_candidate_activity(derived_cid) or ((cfg.jobs_enabled or jobs.has_linked_jobs(active_store)) and jobs.has_candidate_application(active_store, derived_cid)):
            raise HTTPException(
                status_code=403,
                detail="Accounts with candidate assessment or application activity cannot be promoted to Recruiter or Admin",
            )
        if not hasattr(active_store, "set_user_role"):
            raise HTTPException(status_code=501, detail="User role provisioning requires Supabase store")
        try:
            active_store.set_user_role(user_id, payload.role)
            return {"role": payload.role}
        except KeyError as exc:
            raise HTTPException(status_code=404, detail="User profile not found") from exc

    @app.post("/api/v1/demo/reset")
    def reset_demo(
        user: AuthUser = Depends(require_roles("reviewer")),
    ):
        if cfg.app_env.lower() in {"production", "prod"}:
            raise HTTPException(status_code=403, detail="Demo reset is disabled in production")
        active_store.reset_demo()
        return get_workflow_state(user=user)

    return app


app = create_app()
