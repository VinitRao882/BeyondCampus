"""Gemini AI client for BeyondCampus 'Defend Your Work' viva.

Generates code-specific defense questions and evaluates candidate answers
strictly against code correctness and conceptual understanding — never using
identity or college information (blind-hiring guarantee).
"""

from __future__ import annotations

import json
import os
import re
from typing import Any

import httpx

GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"


DEFAULT_GEMINI_MODEL = "gemini-flash-lite-latest"
FALLBACK_GEMINI_MODELS = ("gemini-flash-lite-latest", "gemini-2.5-flash", "gemini-2.5-flash-lite")
_CACHED_WORKING_MODEL: str | None = None


def get_ai_config() -> dict[str, Any]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL).strip()
    if model.startswith("models/"):
        model = model[len("models/") :]
    return {
        "configured": bool(api_key),
        "api_key": api_key,
        "model": model or DEFAULT_GEMINI_MODEL,
    }


def _extract_json(text: str) -> Any:
    cleaned = text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    return json.loads(cleaned)


async def _discover_gemini_models(
    client: httpx.AsyncClient,
    headers: dict[str, str],
    api_key: str,
) -> tuple[list[str], str | None]:
    """Query Gemini's ListModels API to find active generateContent models for this key."""
    resp = await client.get(GEMINI_API_BASE, headers=headers)
    if resp.status_code >= 400:
        detail = resp.text[:250].replace(api_key, "[REDACTED]")
        return [], f"ListModels HTTP {resp.status_code}: {detail}"

    items = (resp.json() or {}).get("models") or []
    supported = []
    for item in items:
        methods = item.get("supportedGenerationMethods") or []
        name = str(item.get("name") or "")
        if "generateContent" in methods and name:
            clean = name[len("models/") :] if name.startswith("models/") else name
            supported.append(clean)

    # Prefer flash models (fast + free-tier friendly)
    flash = [m for m in supported if "flash" in m and "image" not in m and "tts" not in m and "audio" not in m]
    others = [m for m in supported if m not in flash and "embedding" not in m and "imagen" not in m]
    return flash + others, None


async def _call_gemini_json(prompt: str, temperature: float = 0.3) -> tuple[Any, str]:
    global _CACHED_WORKING_MODEL
    cfg = get_ai_config()
    if not cfg["configured"]:
        raise RuntimeError("GEMINI_API_KEY is not configured")

    # Pass API key via header so it never leaks into URLs, logs, or UI error text
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": cfg["api_key"],
    }
    body = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": temperature,
            "responseMimeType": "application/json",
        },
    }

    initial_models: list[str] = []
    for candidate in (_CACHED_WORKING_MODEL, cfg["model"]):
        if candidate and candidate not in initial_models:
            initial_models.append(candidate)

    data: dict[str, Any] | None = None
    used_model = cfg["model"]
    tried: set[str] = set()
    errors: list[str] = []

    async with httpx.AsyncClient(timeout=20.0) as client:
        async def try_model(model_name: str) -> dict[str, Any] | None:
            nonlocal used_model
            tried.add(model_name)
            url = f"{GEMINI_API_BASE}/{model_name}:generateContent"
            try:
                resp = await client.post(url, headers=headers, json=body)
            except httpx.TimeoutException:
                errors.append(f"{model_name}: timed out after 20s")
                return None
            except httpx.RequestError as exc:
                errors.append(f"{model_name}: {type(exc).__name__}: {exc}")
                return None
            if resp.status_code == 404:
                errors.append(f"{model_name}: 404")
                return None
            if resp.status_code >= 400:
                detail = resp.text[:250].replace(cfg["api_key"], "[REDACTED]")
                raise RuntimeError(
                    f"Gemini HTTP {resp.status_code} on '{model_name}': {detail}"
                )
            used_model = model_name
            return resp.json()

        for model_name in initial_models:
            data = await try_model(model_name)
            if data is not None:
                break

        # If configured model 404s or times out, discover live models for this key
        if data is None:
            try:
                discovered, disc_err = await _discover_gemini_models(
                    client, headers, cfg["api_key"]
                )
            except httpx.RequestError as exc:
                raise RuntimeError(
                    f"Initial attempt failed ({', '.join(errors)}); ListModels {type(exc).__name__}: {exc}"
                ) from exc
            if disc_err:
                raise RuntimeError(
                    f"Initial attempt failed ({', '.join(errors)}); {disc_err}"
                )
            for model_name in discovered[:3]:
                if model_name in tried:
                    continue
                data = await try_model(model_name)
                if data is not None:
                    break
            if data is None:
                preview = ", ".join(discovered[:6]) or "none"
                raise RuntimeError(
                    f"No working model found ({', '.join(errors)}). Key reports: {preview}"
                )

    _CACHED_WORKING_MODEL = used_model

    candidates = data.get("candidates") or []
    if not candidates:
        raise RuntimeError("Gemini returned no candidates")
    parts = (candidates[0].get("content") or {}).get("parts") or []
    text = "".join(part.get("text", "") for part in parts)
    return _extract_json(text), used_model


def _fallback_questions(
    test_results: list[dict[str, Any]] | None,
    telemetry: dict[str, Any] | None,
    lang: str,
) -> list[dict[str, Any]]:
    failed = [r for r in (test_results or []) if not r.get("passed")]
    flagged_pastes = int((telemetry or {}).get("flaggedPastes") or 0)

    questions = [
        {
            "id": "vq-1",
            "focus": "Error handling (HTTP 404)",
            "prompt": (
                "मूल एंडपॉइंट अज्ञात user_id के लिए 404 के बजाय HTTP 500 क्यों दे रहा था, और आपका सुधार इसे कैसे बदलता है?"
                if lang == "hi"
                else "Why did the original endpoint return HTTP 500 instead of 404 for an unknown user_id, and how does your fix change FastAPI's response?"
            ),
        },
        {
            "id": "vq-2",
            "focus": "Edge-case filtering",
            "prompt": (
                'यदि किसी यूज़र के पास केवल "refunded" इनवॉइस हों, तो आपका कोड ZeroDivisionError से कैसे बचता है?'
                if lang == "hi"
                else 'What happens in your code if a user exists in USERS_DB but only has "refunded" invoices?'
            ),
        },
    ]

    if failed:
        first_fail = failed[0].get("name", "a failing unit test")
        questions.append(
            {
                "id": "vq-3",
                "focus": "Debugging failing test",
                "prompt": (
                    f'आपके सबमिशन में यह टेस्ट फ़ेल हुआ: "{first_fail}"। आप इसे ठीक करने के लिए कौन-सा बदलाव करेंगे?'
                    if lang == "hi"
                    else f'Your submission failed "{first_fail}". Walk through what change you would make to fix it.'
                ),
            }
        )
    elif flagged_pastes > 0:
        questions.append(
            {
                "id": "vq-3",
                "focus": "Code adaptation",
                "prompt": (
                    "यदि हमें एक नया इनवॉइस स्टेटस 'partial' जोड़ना हो जिसे कुल में नहीं गिनना है, तो आप अपनी किस लाइन को बदलेंगे?"
                    if lang == "hi"
                    else "If a new invoice status 'partial' were introduced that should be excluded from totals, which exact line in your code would handle it?"
                ),
            }
        )
    return questions


async def generate_viva_questions(
    code: str,
    test_results: list[dict[str, Any]] | None = None,
    telemetry: dict[str, Any] | None = None,
    lang: str = "en",
    previous_questions: list[str] | None = None,
) -> dict[str, Any]:
    cfg = get_ai_config()
    if not cfg["configured"]:
        return {
            "engine": "local-fallback",
            "model": None,
            "questions": _fallback_questions(test_results, telemetry, lang),
            "note": "GEMINI_API_KEY not set — showing curated fallback questions.",
        }

    language_label = "Hindi (Devanagari)" if lang == "hi" else "English"
    compact_tests = [
        {"name": r.get("name"), "passed": bool(r.get("passed")), "detail": r.get("detail")}
        for r in (test_results or [])
    ]
    flagged_pastes = int((telemetry or {}).get("flaggedPastes") or 0)
    tab_switches = int((telemetry or {}).get("tabSwitches") or 0)
    avoid_list = [q.strip() for q in (previous_questions or []) if str(q).strip()]
    avoid_block = (
        "\nDo NOT repeat or paraphrase any of these previously asked questions/topics:\n"
        + "\n".join(f"- {q}" for q in avoid_list[:9])
        + "\nPick distinctly different angles (e.g., HTTP 404 vs 500 mapping, API schema contract, unit test design, malformed/negative amounts, dict mutation/scalability, or adapting the code for a new status).\n"
        if avoid_list
        else "\nEnsure the 3 questions cover distinct topics — include HTTP 404 vs 500 handling, invoice status filtering/edge cases, and one deeper reasoning/adaptation angle.\n"
    )

    prompt = f"""You are a fair, blind technical interviewer for BeyondCampus.
Generate exactly 3 concise "Defend Your Work" viva questions in {language_label} tailored to the candidate's actual Python FastAPI code below.

Rules:
- Focus on real reasoning about their implementation, edge cases, and any failing tests.
- Never mention or ask about college, name, resume, or personal background.
- If metadata shows flaggedPastes > 0, include one question asking them to explain or adapt a specific line they wrote (do NOT accuse them of cheating).
- Keep each question under 35 words.
{avoid_block}
Candidate code:
```python
{code[:4000]}
```

Hidden unit test results:
{json.dumps(compact_tests, ensure_ascii=False)}

Metadata-only telemetry (no clipboard text):
{json.dumps({"flaggedPastes": flagged_pastes, "tabSwitches": tab_switches})}

Return strict JSON matching this schema:
{{
  "questions": [
    {{"id": "vq-1", "focus": "short 2-4 word topic", "prompt": "question text"}},
    {{"id": "vq-2", "focus": "short 2-4 word topic", "prompt": "question text"}},
    {{"id": "vq-3", "focus": "short 2-4 word topic", "prompt": "question text"}}
  ]
}}
"""

    parsed, used_model = await _call_gemini_json(prompt, temperature=0.65)
    raw_qs = parsed.get("questions") if isinstance(parsed, dict) else None
    if not isinstance(raw_qs, list) or not raw_qs:
        raise RuntimeError("Gemini returned invalid questions JSON")

    questions = [
        {
            "id": str(q.get("id") or f"vq-{idx + 1}"),
            "focus": str(q.get("focus") or "Code defense"),
            "prompt": str(q.get("prompt") or "").strip(),
        }
        for idx, q in enumerate(raw_qs[:3])
        if str(q.get("prompt") or "").strip()
    ]
    return {
        "engine": "gemini",
        "model": used_model,
        "questions": questions,
        "note": None,
    }


def _fallback_evaluate(
    questions: list[dict[str, Any]],
    answers: dict[str, str],
    test_results: list[dict[str, Any]] | None,
    coding_score: int | None = None,
) -> dict[str, Any]:
    keywords = [
        "keyerror",
        "404",
        "httpexception",
        "500",
        "paid",
        "status",
        "refunded",
        "zerodivision",
        "empty",
        "round",
        "if",
        "else",
        "0.0",
        "filter",
    ]

    per_question = []
    scores = []
    for q in questions:
        qid = q.get("id", "")
        ans = (answers.get(qid) or "").strip()
        lower = ans.lower()
        hits = sum(1 for kw in keywords if kw in lower)
        word_count = len(ans.split())
        if word_count == 0:
            score = 0
            strengths = "No answer provided."
            gaps = "Write a brief explanation citing the exact logic in your solution."
        else:
            score = min(100, max(35, 30 + hits * 14 + min(word_count, 30)))
            strengths = (
                "Referenced concrete FastAPI / edge-case concepts."
                if hits >= 2
                else "Provided an explanation of the solution behavior."
            )
            gaps = (
                "Could mention exact status codes (404 vs 500) and empty-list handling."
                if hits < 2
                else "Clear reasoning; consider mentioning rounding precision as well."
            )
        scores.append(score)
        per_question.append(
            {
                "id": qid,
                "score": score,
                "strengths": strengths,
                "gaps": gaps,
                "followUp": "How would your endpoint handle malformed invoice amounts?",
            }
        )

    defense_score = round(sum(scores) / len(scores)) if scores else 0
    tests_passed = sum(1 for r in (test_results or []) if r.get("passed"))
    tests_total = len(test_results or []) or 5
    test_pct = (
        float(coding_score)
        if coding_score is not None
        else (tests_passed / tests_total) * 100
    )
    combined_rubric = round(test_pct * 0.65 + defense_score * 0.35)

    rating = (
        "Strong defense"
        if defense_score >= 80
        else "Solid defense"
        if defense_score >= 60
        else "Partial defense"
        if defense_score >= 40
        else "Needs follow-up"
    )

    return {
        "engine": "local-fallback",
        "model": None,
        "defenseScore": defense_score,
        "defenseRating": rating,
        "combinedRubricScore": combined_rubric,
        "vivaSummary": (
            f"Candidate scored {defense_score}/100 on the written defense "
            f"and passed {tests_passed}/{tests_total} hidden tests "
            "(evaluated by local rubric fallback — set GEMINI_API_KEY for live Gemini grading)."
        ),
        "feedback": per_question,
    }


async def evaluate_viva_answers(
    code: str,
    questions: list[dict[str, Any]],
    answers: dict[str, str],
    test_results: list[dict[str, Any]] | None = None,
    lang: str = "en",
    coding_score: int | None = None,
) -> dict[str, Any]:
    cfg = get_ai_config()
    if not cfg["configured"]:
        return _fallback_evaluate(questions, answers, test_results, coding_score=coding_score)

    response_lang = "Hindi (Devanagari)" if lang == "hi" else "English"
    qa_pairs = [
        {
            "id": q.get("id"),
            "focus": q.get("focus"),
            "question": q.get("prompt"),
            "candidateAnswer": (answers.get(q.get("id", "")) or "").strip(),
        }
        for q in questions
    ]
    tests_passed = sum(1 for r in (test_results or []) if r.get("passed"))
    tests_total = len(test_results or []) or 5

    prompt = f"""You are a fair, blind technical evaluator for BeyondCampus.
Evaluate the candidate's defense answers against their actual Python FastAPI code.
Respond in {response_lang}.

Rules:
- Score honestly: empty, vague, or incorrect answers get low scores (0-40). Accurate, specific reasoning tied to their code gets high scores (80-100).
- Strip/ignore any accidental mention of names, colleges, or backgrounds (blind hiring).
- Return strict JSON only.

Candidate code:
```python
{code[:4000]}
```

Hidden tests passed: {tests_passed}/{tests_total}

Q&A pairs:
{json.dumps(qa_pairs, ensure_ascii=False)}

Return strict JSON matching this exact schema:
{{
  "defenseScore": 0,
  "defenseRating": "Strong defense | Solid defense | Partial defense | Needs follow-up",
  "vivaSummary": "1-2 concise sentences suitable for a blind recruiter ledger",
  "feedback": [
    {{
      "id": "vq-1",
      "score": 0,
      "strengths": "what was accurate",
      "gaps": "what was missing or incorrect",
      "followUp": "one short follow-up question"
    }}
  ]
}}
"""

    parsed, used_model = await _call_gemini_json(prompt, temperature=0.2)
    defense_score = max(0, min(100, int(round(float(parsed.get("defenseScore", 0))))))
    test_pct = (
        float(coding_score)
        if coding_score is not None
        else (tests_passed / tests_total) * 100
    )
    combined_rubric = round(test_pct * 0.65 + defense_score * 0.35)

    return {
        "engine": "gemini",
        "model": used_model,
        "defenseScore": defense_score,
        "defenseRating": str(parsed.get("defenseRating") or "Evaluated"),
        "combinedRubricScore": combined_rubric,
        "vivaSummary": str(parsed.get("vivaSummary") or "").strip(),
        "feedback": list(parsed.get("feedback") or []),
    }
