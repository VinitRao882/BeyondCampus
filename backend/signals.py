"""Coding score, telemetry cadence analysis, and skill/trust signal engine.

Strictly metadata-only: never inspects raw clipboard text, webcam, or
candidate identity/college information (blind-hiring guarantee).
"""

from __future__ import annotations

from typing import Any

# Weighted rubric for task-fastapi-001 (sums to 100)
TEST_WEIGHTS: dict[str, int] = {
    "t1": 25,  # Valid user with mixed paid/pending invoices
    "t2": 25,  # Unknown user_id returns HTTP 404 (not 500)
    "t3": 20,  # Empty invoice list zero-division guard
    "t4": 15,  # Refunded-only invoices edge case
    "t5": 15,  # Rounding precision & exact 4-key schema
}

PASTE_FLAG_THRESHOLD = 40
HIGH_PASTE_CHARS = 120


def calculate_coding_score(test_results: list[dict[str, Any]]) -> dict[str, Any]:
    """Compute a weighted 0-100 coding score and per-test point breakdown."""
    breakdown: list[dict[str, Any]] = []
    earned = 0
    possible = 0

    for item in test_results or []:
        tid = str(item.get("id") or "")
        weight = TEST_WEIGHTS.get(tid, 0)
        passed = bool(item.get("passed"))
        pts = weight if passed else 0
        earned += pts
        possible += weight
        breakdown.append(
            {
                "id": tid,
                "name": item.get("name", tid),
                "weight": weight,
                "earned": pts,
                "passed": passed,
            }
        )

    if possible == 0 and test_results:
        passed_count = sum(1 for item in test_results if item.get("passed"))
        score = round((passed_count / len(test_results)) * 100)
    elif possible > 0:
        score = round((earned / possible) * 100)
    else:
        score = 0

    return {
        "codingScore": max(0, min(100, int(score))),
        "pointsEarned": earned,
        "pointsPossible": possible or 100,
        "breakdown": breakdown,
    }


def analyze_telemetry(
    telemetry_logs: dict[str, Any] | None,
    coding_score: int = 0,
) -> dict[str, Any]:
    """Analyze metadata-only edit cadence, paste bursts, and tab switches."""
    logs = telemetry_logs or {}
    total_edits = max(0, int(logs.get("totalEdits") or 0))
    edits_in_window = max(0, int(logs.get("editsInWindow") or 0))
    tab_switches = max(0, int(logs.get("tabSwitches") or 0))

    raw_history = logs.get("windowHistory") or []
    active_buckets = [
        int(w.get("count") or 0)
        for w in raw_history
        if isinstance(w, dict) and int(w.get("count") or 0) > 0
    ]
    if edits_in_window > 0:
        active_buckets.append(edits_in_window)

    avg_edits_per_window = (
        round(sum(active_buckets) / len(active_buckets), 1)
        if active_buckets
        else float(total_edits)
    )
    peak_edits_per_window = max(active_buckets) if active_buckets else total_edits

    paste_events = [p for p in (logs.get("pasteEvents") or []) if isinstance(p, dict)]
    paste_lengths = [max(0, int(p.get("chars") or 0)) for p in paste_events]
    paste_count = len(paste_lengths)
    total_paste_chars = sum(paste_lengths)
    max_paste_chars = max(paste_lengths) if paste_lengths else 0
    flagged_pastes = int(
        logs.get("flaggedPastes")
        if logs.get("flaggedPastes") is not None
        else sum(1 for ch in paste_lengths if ch > PASTE_FLAG_THRESHOLD)
    )

    tab_switch_level = (
        "high" if tab_switches >= 6 else "moderate" if tab_switches >= 3 else "low"
    )

    flags: list[str] = []
    reasons: list[str] = []

    if flagged_pastes >= 2:
        flags.append("multiple_paste_bursts")
        reasons.append(f"{flagged_pastes} paste events exceeded {PASTE_FLAG_THRESHOLD} chars (max {max_paste_chars} chars).")
    elif flagged_pastes == 1:
        flags.append("paste_burst_gt_40")
        reasons.append(f"1 paste event exceeded {PASTE_FLAG_THRESHOLD} chars ({max_paste_chars} chars).")

    if max_paste_chars >= HIGH_PASTE_CHARS:
        flags.append("large_paste_burst")
        reasons.append(f"Single paste length ({max_paste_chars} chars) is above the {HIGH_PASTE_CHARS}-char review marker.")

    if coding_score >= 60 and total_edits < 25:
        flags.append("minimal_edit_activity")
        reasons.append(f"High test score ({coding_score}/100) recorded with low edit count ({total_edits} edits).")

    if tab_switch_level == "high":
        flags.append("frequent_tab_switches")
        reasons.append(f"{tab_switches} tab switches recorded during the session.")
    elif tab_switch_level == "moderate":
        reasons.append(f"{tab_switches} tab switches recorded (moderate).")

    if (
        flagged_pastes >= 2
        or max_paste_chars >= HIGH_PASTE_CHARS
        or ("minimal_edit_activity" in flags and flagged_pastes >= 1)
    ):
        cadence_profile = "high-paste-risk"
    elif "minimal_edit_activity" in flags:
        cadence_profile = "minimal-editing"
    elif flagged_pastes == 1 or (
        len(active_buckets) >= 2 and avg_edits_per_window > 0 and peak_edits_per_window >= avg_edits_per_window * 2.5
    ):
        cadence_profile = "bursty"
    else:
        cadence_profile = "organic"

    if not reasons:
        reasons.append("Steady edit cadence with no flagged paste bursts or excessive tab switches.")

    return {
        "cadenceProfile": cadence_profile,
        "totalEdits": total_edits,
        "activeWindows": len(active_buckets),
        "avgEditsPerWindow": avg_edits_per_window,
        "peakEditsPerWindow": peak_edits_per_window,
        "pasteCount": paste_count,
        "totalPasteChars": total_paste_chars,
        "maxPasteChars": max_paste_chars,
        "flaggedPastes": flagged_pastes,
        "tabSwitches": tab_switches,
        "tabSwitchLevel": tab_switch_level,
        "flags": flags,
        "reasons": reasons,
    }


def generate_skill_and_trust_signals(
    test_results: list[dict[str, Any]],
    cadence: dict[str, Any],
    defense_score: int | None = None,
) -> dict[str, Any]:
    """Generate structured blind skill signals and metadata-only trust signals."""
    by_id = {str(item.get("id") or ""): bool(item.get("passed")) for item in (test_results or [])}

    def level(cond: bool) -> str:
        return "strong" if cond else "needs-work"

    explanation_level = (
        "pending"
        if defense_score is None
        else "strong"
        if defense_score >= 75
        else "moderate"
        if defense_score >= 50
        else "weak"
    )

    skill_signals = {
        "errorHandling": level(by_id.get("t2", False)),
        "dataFiltering": level(by_id.get("t1", False) and by_id.get("t4", False)),
        "edgeCaseSafety": level(by_id.get("t3", False) and by_id.get("t4", False)),
        "schemaPrecision": level(by_id.get("t5", False)),
        "codeExplanation": explanation_level,
    }

    trust_score = 100
    flags = list(cadence.get("flags") or [])
    reasons = list(cadence.get("reasons") or [])

    if "multiple_paste_bursts" in flags:
        trust_score -= 30
    elif "paste_burst_gt_40" in flags:
        trust_score -= 18

    if "large_paste_burst" in flags:
        trust_score -= 15
    if "minimal_edit_activity" in flags:
        trust_score -= 20
    if "frequent_tab_switches" in flags:
        trust_score -= 12
    elif cadence.get("tabSwitchLevel") == "moderate":
        trust_score -= 5

    # Blind fairness rule: strong live defense can clear an integrity flag.
    cleared_by_defense = False
    if defense_score is not None and defense_score >= 75 and flags:
        trust_score = min(100, trust_score + 20)
        cleared_by_defense = True
        reasons = reasons + [
            f"Strong live defense ({defense_score}/100) supports clearing process flag for review."
        ]

    trust_score = max(0, min(100, trust_score))

    if cleared_by_defense:
        status = "cleared"
        recommendation = "Cleared after live defense"
    elif trust_score < 80 or "multiple_paste_bursts" in flags or "large_paste_burst" in flags:
        status = "flagged"
        recommendation = "Send to Reviewer Console"
    else:
        status = "verified"
        recommendation = "Auto-verified"

    trust_signals = {
        "status": status,
        "trustScore": trust_score,
        "cadenceProfile": cadence.get("cadenceProfile", "organic"),
        "flags": flags,
        "reasons": reasons,
        "reviewRecommendation": recommendation,
        "clearedByDefense": cleared_by_defense,
    }

    return {
        "skillSignals": skill_signals,
        "trustSignals": trust_signals,
    }
