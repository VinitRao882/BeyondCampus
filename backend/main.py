"""BeyondCampus FastAPI backend integrating Judge0 + Gemini AI."""

from __future__ import annotations

import os
import uuid
from datetime import datetime, timezone
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()

from ai_client import (  # noqa: E402
    _fallback_evaluate,
    _fallback_questions,
    evaluate_viva_answers,
    generate_viva_questions,
    get_ai_config,
)
from judge0_client import (  # noqa: E402
    get_judge0_config,
    is_local_python_enabled,
    run_code_on_judge0,
    run_local_python_harness,
    run_local_simulator,
)
from signals import (  # noqa: E402
    analyze_telemetry,
    calculate_coding_score,
    generate_skill_and_trust_signals,
)

app = FastAPI(title="BeyondCampus API", version="0.2.0")

frontend_origin = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        frontend_origin,
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class RunSubmissionRequest(BaseModel):
    taskId: str = "task-fastapi-001"
    code: str
    telemetryLogs: dict[str, Any] = Field(default_factory=dict)


class VivaQuestionsRequest(BaseModel):
    taskId: str = "task-fastapi-001"
    code: str
    testResults: list[dict[str, Any]] = Field(default_factory=list)
    telemetryLogs: dict[str, Any] = Field(default_factory=dict)
    previousQuestions: list[str] = Field(default_factory=list)
    lang: str = "en"


class VivaEvaluateRequest(BaseModel):
    taskId: str = "task-fastapi-001"
    code: str
    questions: list[dict[str, Any]]
    answers: dict[str, str]
    testResults: list[dict[str, Any]] = Field(default_factory=list)
    telemetryLogs: dict[str, Any] = Field(default_factory=dict)
    codingScore: int | None = None
    lang: str = "en"


@app.get("/api/v1/health")
async def health_check() -> dict[str, Any]:
    j0 = get_judge0_config()
    ai = get_ai_config()
    return {
        "ok": True,
        "judge0": {
            "baseUrl": j0["base_url"],
            "mode": j0["mode"],
            "languageId": j0["language_id"],
            "localPythonFallback": is_local_python_enabled(),
            "configured": True,
        },
        "ai": {
            "provider": "gemini",
            "model": ai["model"],
            "configured": ai["configured"],
        },
    }


@app.post("/api/v1/submissions/run")
async def run_submission(req: RunSubmissionRequest) -> dict[str, Any]:
    fallback_reason: str | None = None
    try:
        exec_result = await run_code_on_judge0(req.code)
    except Exception as exc:
        fallback_reason = str(exc)
        if is_local_python_enabled():
            try:
                exec_result = await run_local_python_harness(req.code)
            except Exception as local_exc:
                fallback_reason = f"{fallback_reason} | Local Python failed: {local_exc}"
                exec_result = run_local_simulator(req.code)
        else:
            exec_result = run_local_simulator(req.code)

    results = exec_result["results"]
    passed_count = sum(1 for item in results if item.get("passed"))
    score_info = calculate_coding_score(results)
    cadence = analyze_telemetry(req.telemetryLogs, coding_score=score_info["codingScore"])
    signals = generate_skill_and_trust_signals(results, cadence)

    return {
        "taskId": req.taskId,
        "submittedAt": datetime.now(timezone.utc).isoformat(),
        "passedCount": passed_count,
        "totalCount": len(results),
        "codingScore": score_info["codingScore"],
        "scoreBreakdown": score_info["breakdown"],
        "results": results,
        "cadenceAnalysis": cadence,
        "skillSignals": signals["skillSignals"],
        "trustSignals": signals["trustSignals"],
        "trustSignal": signals["trustSignals"]["status"],
        "submissionId": f"SUB-{uuid.uuid4().hex[:6].upper()}",
        "engine": exec_result["engine"],
        "judge0Mode": exec_result["judge0Mode"],
        "judge0Token": exec_result["judge0Token"],
        "executionTime": exec_result["executionTime"],
        "memoryKb": exec_result["memoryKb"],
        "status": exec_result["status"],
        "stderr": exec_result["stderr"],
        "fallbackReason": fallback_reason,
    }


@app.post("/api/v1/viva/questions")
async def create_viva_questions(req: VivaQuestionsRequest) -> dict[str, Any]:
    try:
        return await generate_viva_questions(
            code=req.code,
            test_results=req.testResults,
            telemetry=req.telemetryLogs,
            lang=req.lang,
            previous_questions=req.previousQuestions,
        )
    except Exception as exc:
        err_msg = str(exc).strip() or type(exc).__name__
        return {
            "engine": "local-fallback",
            "model": None,
            "questions": _fallback_questions(req.testResults, req.telemetryLogs, req.lang),
            "note": f"Gemini fallback triggered: {err_msg}",
        }


@app.post("/api/v1/viva/evaluate")
async def score_viva(req: VivaEvaluateRequest) -> dict[str, Any]:
    score_info = calculate_coding_score(req.testResults)
    coding_score = (
        req.codingScore if req.codingScore is not None else score_info["codingScore"]
    )
    try:
        res = await evaluate_viva_answers(
            code=req.code,
            questions=req.questions,
            answers=req.answers,
            test_results=req.testResults,
            lang=req.lang,
            coding_score=coding_score,
        )
    except Exception as exc:
        res = _fallback_evaluate(
            req.questions,
            req.answers,
            req.testResults,
            coding_score=coding_score,
        )
        res["fallbackReason"] = str(exc).strip() or type(exc).__name__

    cadence = analyze_telemetry(req.telemetryLogs, coding_score=coding_score)
    signals = generate_skill_and_trust_signals(
        req.testResults,
        cadence,
        defense_score=res.get("defenseScore"),
    )
    res["codingScore"] = coding_score
    res["cadenceAnalysis"] = cadence
    res["skillSignals"] = signals["skillSignals"]
    res["trustSignals"] = signals["trustSignals"]
    return res
