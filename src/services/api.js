// Unified async API layer for BeyondCampus.
// Supports Janhavi's FastAPI + Supabase backend (VITE_USE_MOCK_API=false),
// Shivraj's Judge0 + Gemini AI + Signals Engine, and full local offline fallback.

import { get, set } from 'idb-keyval';
import { CANDIDATES, SHORTLIST_CUTOFF, TASK_BRIEF, VIVA_QUESTIONS } from './mockData.js';
import { percent } from './workflowRules.js';
import { ENV } from './env.js';
import { supabase } from './supabaseClient.js';
import { withRequestDeadline, withVivaDeadline, normalizeVivaQuestions } from './vivaRequests.js';

export const API_BASE_URL = ENV.apiBaseUrl.replace(/\/+$/, '');
export const USE_MOCK_API = ENV.useMockApi;

const SESSION_KEY = 'bc_assessment_session_v1';

const TEST_WEIGHTS = {
  t1: 25,
  t2: 25,
  t3: 20,
  t4: 15,
  t5: 15,
};

const delay = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms));

async function requestJson(path, options = {}) {
  let authHeader = {};
  if (supabase) {
    try {
      const { data } = await supabase.auth.getSession();
      const token = data?.session?.access_token;
      if (token) {
        authHeader = { Authorization: `Bearer ${token}` };
      }
    } catch {
      // Proceed without Bearer header if session retrieval fails
    }
  }
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...authHeader,
      ...(options.headers || {}),
    },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw Object.assign(new Error(body.detail || `Backend error (${res.status})`), { status: res.status });
  }
  return res.json();
}

function computeLocalCodingScore(results = []) {
  let earned = 0;
  let possible = 0;
  const breakdown = results.map((item) => {
    const weight = TEST_WEIGHTS[item.id] ?? 0;
    const pts = item.passed ? weight : 0;
    earned += pts;
    possible += weight;
    return {
      id: item.id,
      name: item.name,
      weight,
      earned: pts,
      passed: Boolean(item.passed),
    };
  });
  const codingScore =
    possible > 0
      ? Math.round((earned / possible) * 100)
      : results.length
      ? Math.round((results.filter((r) => r.passed).length / results.length) * 100)
      : 0;
  return { codingScore, breakdown };
}

function analyzeLocalTelemetry(telemetryLogs = {}, codingScore = 0) {
  const totalEdits = Math.max(0, Number(telemetryLogs.totalEdits) || 0);
  const editsInWindow = Math.max(0, Number(telemetryLogs.editsInWindow) || 0);
  const tabSwitches = Math.max(0, Number(telemetryLogs.tabSwitches) || 0);
  const activeBuckets = (telemetryLogs.windowHistory || [])
    .map((w) => Number(w?.count) || 0)
    .filter((c) => c > 0);
  if (editsInWindow > 0) activeBuckets.push(editsInWindow);

  const avgEditsPerWindow = activeBuckets.length
    ? Math.round((activeBuckets.reduce((a, b) => a + b, 0) / activeBuckets.length) * 10) / 10
    : totalEdits;
  const peakEditsPerWindow = activeBuckets.length ? Math.max(...activeBuckets) : totalEdits;

  const pasteEvents = telemetryLogs.pasteEvents || [];
  const lengths = pasteEvents.map((p) => Math.max(0, Number(p?.chars) || 0));
  const totalPasteChars = lengths.reduce((a, b) => a + b, 0);
  const maxPasteChars = lengths.length ? Math.max(...lengths) : 0;
  const flaggedPastes =
    Math.max(Number(telemetryLogs.flaggedPastes) || 0, lengths.filter((ch) => ch > 40).length);

  const tabSwitchLevel =
    tabSwitches >= 6 ? 'high' : tabSwitches >= 3 ? 'moderate' : 'low';

  const flags = [];
  const reasons = [];
  if (flaggedPastes >= 2) {
    flags.push('multiple_paste_bursts');
    reasons.push(`${flaggedPastes} paste events exceeded 40 chars (max ${maxPasteChars} chars).`);
  } else if (flaggedPastes === 1) {
    flags.push('paste_burst_gt_40');
    reasons.push(`1 paste event exceeded 40 chars (${maxPasteChars} chars).`);
  }
  if (maxPasteChars >= 120) {
    flags.push('large_paste_burst');
    reasons.push(`Single paste length (${maxPasteChars} chars) is above the 120-char review marker.`);
  }
  if (codingScore >= 60 && totalEdits < 25) {
    flags.push('minimal_edit_activity');
    reasons.push(`High test score (${codingScore}/100) recorded with low edit count (${totalEdits} edits).`);
  }
  if (tabSwitchLevel === 'high') {
    flags.push('frequent_tab_switches');
    reasons.push(`${tabSwitches} tab switches recorded during the session.`);
  } else if (tabSwitchLevel === 'moderate') {
    reasons.push(`${tabSwitches} tab switches recorded (moderate).`);
  }

  let cadenceProfile = 'organic';
  if (
    flaggedPastes >= 2 ||
    maxPasteChars >= 120 ||
    (flags.includes('minimal_edit_activity') && flaggedPastes >= 1)
  ) {
    cadenceProfile = 'high-paste-risk';
  } else if (flags.includes('minimal_edit_activity')) {
    cadenceProfile = 'minimal-editing';
  } else if (
    flaggedPastes === 1 ||
    (activeBuckets.length >= 2 && avgEditsPerWindow > 0 && peakEditsPerWindow >= avgEditsPerWindow * 2.5)
  ) {
    cadenceProfile = 'bursty';
  }

  if (!reasons.length) {
    reasons.push('Steady edit cadence with no flagged paste bursts or excessive tab switches.');
  }

  return {
    cadenceProfile,
    totalEdits,
    activeWindows: activeBuckets.length,
    avgEditsPerWindow,
    peakEditsPerWindow,
    pasteCount: pasteEvents.length,
    totalPasteChars,
    maxPasteChars,
    flaggedPastes,
    tabSwitches,
    tabSwitchLevel,
    flags,
    reasons,
  };
}

function buildLocalSignals(results = [], cadence = {}, defenseScore = null) {
  const byId = Object.fromEntries(results.map((r) => [r.id, Boolean(r.passed)]));
  const lvl = (ok) => (ok ? 'strong' : 'needs-work');
  const skillSignals = {
    errorHandling: lvl(byId.t2),
    dataFiltering: lvl(byId.t1 && byId.t4),
    edgeCaseSafety: lvl(byId.t3 && byId.t4),
    schemaPrecision: lvl(byId.t5),
    codeExplanation:
      defenseScore === null
        ? 'pending'
        : defenseScore >= 75
        ? 'strong'
        : defenseScore >= 50
        ? 'moderate'
        : 'weak',
  };

  let trustScore = 100;
  const flags = [...(cadence.flags || [])];
  const reasons = [...(cadence.reasons || [])];
  if (flags.includes('multiple_paste_bursts')) trustScore -= 30;
  else if (flags.includes('paste_burst_gt_40')) trustScore -= 18;
  if (flags.includes('large_paste_burst')) trustScore -= 15;
  if (flags.includes('minimal_edit_activity')) trustScore -= 20;
  if (flags.includes('frequent_tab_switches')) trustScore -= 12;
  else if (cadence.tabSwitchLevel === 'moderate') trustScore -= 5;

  const clearedByDefense = false;
  if (defenseScore !== null && defenseScore >= 75 && flags.length) {
    // Defense is evidence for a human reviewer; it never clears a flag automatically.
    reasons.push(
      `Strong live defense (${defenseScore}/100) supports human review of the process flag.`
    );
  }
  trustScore = Math.max(0, Math.min(100, trustScore));

  const status = clearedByDefense
    ? 'cleared'
    : trustScore < 80 || flags.includes('paste_burst_gt_40') || flags.includes('multiple_paste_bursts') || flags.includes('large_paste_burst')
    ? 'flagged'
    : 'verified';

  const trustSignals = {
    status,
    trustScore,
    cadenceProfile: cadence.cadenceProfile || 'organic',
    flags,
    reasons,
    reviewRecommendation: clearedByDefense
      ? 'Cleared after live defense'
      : status === 'flagged'
      ? 'Send to Reviewer Console'
      : 'Auto-verified',
    clearedByDefense,
  };

  return { skillSignals, trustSignals };
}

export function loadAssessmentSession() {
  try {
    if (typeof sessionStorage === 'undefined') return {};
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveAssessmentSession(patch) {
  try {
    if (typeof sessionStorage === 'undefined') return patch;
    const next = { ...loadAssessmentSession(), ...patch };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
    return next;
  } catch {
    return patch;
  }
}

export async function fetchBackendHealth() {
  if (USE_MOCK_API) {
    return {
      ok: false,
      judge0: { configured: false, mode: 'offline' },
      ai: { configured: false, provider: 'gemini' },
    };
  }
  try {
    return await withRequestDeadline(async signal => {
      const res = await fetch(`${API_BASE_URL}/health`, { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    }, 2500);
  } catch {
    return {
      ok: false,
      judge0: { configured: false, mode: 'offline' },
      ai: { configured: false, provider: 'gemini' },
    };
  }
}

export async function listTasks() {
  if (USE_MOCK_API) return [TASK_BRIEF];
  try {
    const tasks = await requestJson('/tasks');
    await set('bc-public-task-list-v1', tasks).catch(() => {});
    return tasks;
  } catch (error) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const cached = await get('bc-public-task-list-v1').catch(() => null);
      if (cached) return cached;
    }
    throw error;
  }
}

export async function createTaskApi(task) {
  if (USE_MOCK_API) throw new Error('Connect the backend to publish a real task.');
  return requestJson('/tasks', {method:'POST', body:JSON.stringify(task)});
}

export async function fetchTaskBrief(taskId = 'task-fastapi-001') {
  if (!USE_MOCK_API) {
    try {
      const task = await requestJson(`/tasks/${encodeURIComponent(taskId)}`);
      if (!task.jobOnly) await set(`bc-public-task:${taskId}`, task).catch(() => {});
      return task;
    } catch (error) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const cached = await get(`bc-public-task:${taskId}`).catch(() => null);
        if (cached) return cached;
      }
      throw error;
    }
  }
  await delay(80);
  if (taskId === TASK_BRIEF.id) return TASK_BRIEF;
  return TASK_BRIEF;
}

export async function fetchCandidates() {
  if (!USE_MOCK_API) {
    return requestJson('/candidates');
  }
  await delay(100);
  return CANDIDATES;
}

export async function fetchVivaQuestions(submissionId) {
  if (!USE_MOCK_API) {
    if (!submissionId) throw new Error('Run the coding assessment first.');
    return requestJson('/viva/questions?submissionId=' + encodeURIComponent(submissionId));
  }
  await delay(80);
  return VIVA_QUESTIONS;
}

export async function fetchShortlistCutoff() {
  if (!USE_MOCK_API) {
    const state = await requestJson('/state');
    return state.shortlistCutoff;
  }
  await delay(40);
  return SHORTLIST_CUTOFF;
}

const roundQuery = roundId => roundId ? "?roundId=" + encodeURIComponent(roundId) : "";
export async function fetchReviewRounds() { return USE_MOCK_API ? [] : requestJson("/rounds"); }

export async function fetchWorkflowState(roundId) {
  if (USE_MOCK_API) return null;
  return requestJson('/state' + roundQuery(roundId));
}

function runLocalMockTests({ taskId, code, telemetryLogs, fallbackReason }) {
  const full = code || '';
  const fnIdx = full.indexOf('def get_invoice_summary');
  const normalized = fnIdx !== -1 ? full.slice(fnIdx) : full;
  const has404Check =
    /HTTPException\s*\(/.test(normalized) &&
    /404/.test(normalized) &&
    /(not in|\.get\s*\(|except\s+KeyError)/.test(normalized);
  const filtersPaid =
    /["']paid["']/.test(normalized) &&
    /status/.test(normalized) &&
    /(==|in\s*\()/.test(normalized);
  const guardsZeroDiv =
    /(if\s+[^:\n]+\s+else\s+0|0(?:\.0)?\s+if\s+not|len\([^)]+\)\s*(?:==\s*0|>\s*0|!=\s*0)|if\s+not\s+\w+|if\s+\w+\s*:|max\([^,]+,\s*1\))/.test(
      normalized
    );
  const hasSchemaKeys =
    /["']user_id["']/.test(normalized) &&
    /["']paid_count["']/.test(normalized) &&
    /["']total_paid["']/.test(normalized) &&
    /["']average_invoice["']/.test(normalized);
  const usesPaidListForCount =
    filtersPaid &&
    !/["']paid_count["']\s*:\s*len\(\s*invoices\s*\)/.test(normalized) &&
    !/["']paid_count["']\s*:\s*len\(\s*amounts\s*\)/.test(normalized.split('paid')[0] || '');

  const results = [
    {
      id: 't1',
      name: 'Valid user with mixed paid/pending invoices',
      passed: filtersPaid && hasSchemaKeys,
      detail:
        filtersPaid && hasSchemaKeys
          ? 'Expected total_paid=2000.0, paid_count=2, average=1000.0'
          : 'Did not filter invoices to status == "paid" before summing',
    },
    {
      id: 't2',
      name: 'Unknown user_id returns HTTP 404 (not 500)',
      passed: has404Check,
      detail: has404Check
        ? 'Raised HTTPException(status_code=404)'
        : 'Unhandled KeyError causes HTTP 500 when user_id is missing',
    },
    {
      id: 't3',
      name: 'User with empty invoice list returns 0.0 average',
      passed: guardsZeroDiv && hasSchemaKeys,
      detail: guardsZeroDiv && hasSchemaKeys
        ? 'Zero-division guard returned average_invoice=0.0'
        : 'Division by zero raised when invoice list is empty',
    },
    {
      id: 't4',
      name: 'User with only refunded invoices',
      passed: filtersPaid && guardsZeroDiv && usesPaidListForCount,
      detail:
        filtersPaid && guardsZeroDiv && usesPaidListForCount
          ? 'Refunded invoices excluded and empty paid list handled'
          : 'Refunded invoice counted or ZeroDivisionError after filtering',
    },
    {
      id: 't5',
      name: 'Rounding precision & response schema check',
      passed: filtersPaid && hasSchemaKeys && /round\s*\(/.test(normalized),
      detail:
        filtersPaid && hasSchemaKeys && /round\s*\(/.test(normalized)
          ? 'All 4 required keys present with 2-decimal rounding'
          : 'Ensure non-paid invoices are excluded, all 4 keys exist, and round(..., 2) is used',
    },
  ];

  const passedCount = results.filter((t) => t.passed).length;
  const { breakdown } = computeLocalCodingScore(results);
  const codingScore = percent(passedCount, results.length);
  const cadenceAnalysis = analyzeLocalTelemetry(telemetryLogs, codingScore);
  const { skillSignals, trustSignals } = buildLocalSignals(results, cadenceAnalysis);

  return {
    taskId,
    submittedAt: new Date().toISOString(),
    passedCount,
    totalCount: results.length,
    codingScore,
    scoreBreakdown: breakdown,
    results,
    cadenceAnalysis,
    skillSignals,
    trustSignals,
    trustSignal: trustSignals.status,
    submissionId: `SUB-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    engine: 'local-simulator',
    judge0Mode: 'mock-fallback',
    judge0Token: null,
    executionTime: null,
    memoryKb: null,
    status: 'Simulated',
    stderr: null,
    fallbackReason: fallbackReason || null,
  };
}

/**
 * Runs hidden unit tests against the candidate's Python FastAPI code.
 * Uses the authenticated FastAPI backend in live mode; mock mode is explicitly simulated.
 */
export async function runHiddenTests({ taskId, code, telemetryLogs, candidateId = 'BC-104' }) {
  if (USE_MOCK_API) {
    await delay(500);
    const report = runLocalMockTests({ taskId, code, telemetryLogs });
    return report;
  }

  try {
    const report = await withRequestDeadline(signal => requestJson('/submissions/run', {
      method: 'POST',
      body: JSON.stringify({ taskId, candidateId, code, telemetryLogs }),
      signal,
    }), 100000);
    return report;
  } catch (err) {
    // Client/access errors are not a service outage. Preserve status and detail.
    if (err?.status >= 400 && err.status < 500) throw err;
    const message = err?.name === 'TimeoutError'
      ? 'Assessment timed out. Wait a moment and retry.'
      : err instanceof TypeError
      ? 'Could not connect to the assessment backend. Check your connection and retry.'
      : (err?.message || 'Please retry');
    throw new Error('Assessment service unavailable: ' + message);
  }
}

/**
 * Generates tailored "Defend Your Work" viva questions via FastAPI -> Gemini AI,
 * with bilingual built-in questions only in explicit mock mode.
 */
export async function generateVivaQuestions({
  taskId = 'task-fastapi-001',
  code,
  testReport,
  telemetryLogs,
  previousQuestions = [],
  lang = 'en',
  signal,
}) {
  const buildFallback = (note) => ({
    engine: 'local-fallback',
    model: null,
    questions: VIVA_QUESTIONS.map((q, idx) => ({
      id: q.id,
      focus:
        lang === 'hi'
          ? idx === 0
            ? 'त्रुटि प्रबंधन (HTTP 404)'
            : 'एज-केस फ़िल्टरिंग'
          : idx === 0
          ? 'Error handling (HTTP 404)'
          : 'Edge-case filtering',
      prompt: q.prompt[lang] || q.prompt.en,
    })),
    note,
  });

  if (USE_MOCK_API) {
    await delay(120);
    return buildFallback(null);
  }

  if (!testReport?.submissionId) throw new Error('Run the coding assessment first.');
  const data = await withVivaDeadline(
    (requestSignal) => requestJson('/viva/questions?submissionId=' + encodeURIComponent(testReport.submissionId), { signal: requestSignal }),
    60000, signal
  );
  return normalizeVivaQuestions(data);

}

/**
 * Evaluates candidate's viva answers via FastAPI -> Gemini AI and refreshes
 * combined rubric score + skill & trust signals.
 */
export async function evaluateVivaAnswers({
  taskId = 'task-fastapi-001',
  code,
  testReport,
  telemetryLogs,
  questions,
  answers,
  lang = 'en',
}) {
  const runLocalEval = (fallbackReason = null) => {
    const keywords = [
      'keyerror',
      '404',
      'httpexception',
      '500',
      'paid',
      'status',
      'refunded',
      'zerodivision',
      'empty',
      'round',
      'if',
      'else',
      '0.0',
      'filter',
    ];
    const feedback = questions.map((q) => {
      const ans = (answers[q.id] || '').trim();
      const lower = ans.toLowerCase();
      const hits = keywords.filter((kw) => lower.includes(kw)).length;
      const words = ans ? ans.split(/\s+/).length : 0;
      const score =
        words === 0 ? 0 : Math.min(100, Math.max(35, 30 + hits * 14 + Math.min(words, 30)));
      return {
        id: q.id,
        score,
        strengths:
          words === 0
            ? lang === 'hi'
              ? 'कोई उत्तर नहीं दिया गया।'
              : 'No answer provided.'
            : hits >= 2
            ? lang === 'hi'
              ? 'सटीक FastAPI और एज-केस अवधारणाओं का उल्लेख किया।'
              : 'Referenced concrete FastAPI / edge-case concepts.'
            : lang === 'hi'
            ? 'समाधान के व्यवहार की व्याख्या प्रस्तुत की।'
            : 'Provided an explanation of the solution behavior.',
        gaps:
          hits < 2
            ? lang === 'hi'
              ? 'सटीक स्टेटस कोड (404 बनाम 500) और खाली सूची सुरक्षा का उल्लेख करें।'
              : 'Mention exact status codes (404 vs 500) and empty-list guards.'
            : lang === 'hi'
            ? 'स्पष्ट तर्क है; राउंडिंग सटीकता का भी उल्लेख करें।'
            : 'Clear reasoning; consider mentioning rounding precision too.',
        followUp:
          lang === 'hi'
            ? 'आपका एंडपॉइंट अमान्य इनवॉइस राशि को कैसे संभालेगा?'
            : 'How would your endpoint handle malformed invoice amounts?',
      };
    });
    const defenseScore = feedback.length
      ? Math.round(feedback.reduce((sum, f) => sum + f.score, 0) / feedback.length)
      : 0;
    const codingScore =
      testReport?.codingScore ?? computeLocalCodingScore(testReport?.results || []).codingScore;
    const combinedRubricScore = Math.round(codingScore * 0.70 + defenseScore * 0.30);
    const cadenceAnalysis = analyzeLocalTelemetry(telemetryLogs, codingScore);
    const { skillSignals, trustSignals } = buildLocalSignals(
      testReport?.results || [],
      cadenceAnalysis,
      defenseScore
    );

    const result = {
      engine: 'local-fallback',
      model: null,
      codingScore,
      defenseScore,
      defenseRating:
        defenseScore >= 80
          ? 'Strong defense'
          : defenseScore >= 60
          ? 'Solid defense'
          : defenseScore >= 40
          ? 'Partial defense'
          : 'Needs follow-up',
      combinedRubricScore,
      vivaSummary:
        lang === 'hi'
          ? `लिखित डिफ़ेंस स्कोर ${defenseScore}/100 और कोडिंग टेस्ट स्कोर ${codingScore}/100 रहा (लोकल मूल्यांकन)।`
          : `Candidate scored ${defenseScore}/100 on the written defense and ${codingScore}/100 on weighted coding tests (local rubric fallback).`,
      feedback,
      cadenceAnalysis,
      skillSignals,
      trustSignals,
      fallbackReason,
    };
    return result;
  };

  if (USE_MOCK_API) {
    await delay(250);
    return runLocalEval(null);
  }

  throw new Error('Live viva is graded by the authenticated submission endpoint.');

}

export async function submitVivaApi(payload) {
  if (USE_MOCK_API) return null;
  return withVivaDeadline((signal) => requestJson('/viva/submit', {
    method: 'POST',
    body: JSON.stringify(payload),
    signal,
  }), 90000);
}

export async function publishLiveCandidateApi(payload, roundId) {
  if (USE_MOCK_API) return null;
  return requestJson('/candidates/publish-live' + roundQuery(roundId), {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateReviewerDecisionApi(candidateId, status, note, roundId) {
  if (USE_MOCK_API) return null;
  return requestJson(`/reviewer/candidates/${encodeURIComponent(candidateId)}${roundQuery(roundId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status, note }),
  });
}

export async function updateCutoffApi(cutoff, roundId) {
  if (USE_MOCK_API) return null;
  return requestJson('/recruiter/cutoff' + roundQuery(roundId), {
    method: 'PATCH',
    body: JSON.stringify({ cutoff }),
  });
}

export async function lockScoresApi(roundId) {
  if (USE_MOCK_API) return null;
  return requestJson('/recruiter/lock-scores' + roundQuery(roundId), { method: 'POST' });
}

export function sendInterviewInvitation(candidateId, roundId) {
  return requestJson('/recruiter/invitations' + roundQuery(roundId), {
    method: 'POST', body: JSON.stringify({ candidateId }), cache: 'no-store',
  });
}

export function listInterviewInvitations(signal) {
  return requestJson('/candidate/invitations', { signal, cache: 'no-store' });
}

export function respondInterviewInvitation(invite, decision, signal) {
  return requestJson('/candidate/invitations/' + encodeURIComponent(invite.id) + '/respond' + roundQuery(invite.roundId), {
    method: 'POST', body: JSON.stringify({ decision }), signal, cache: 'no-store',
  });
}

export async function revealIdentitiesApi(reason, roundId) {
  if (USE_MOCK_API) return null;
  return requestJson('/recruiter/reveal' + roundQuery(roundId), {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export async function relockIdentitiesApi(roundId) {
  return requestJson('/recruiter/relock' + roundQuery(roundId), { method: 'POST' });
}

export async function resetDemoApi() {
  if (USE_MOCK_API) return null;
  return requestJson('/demo/reset', { method: 'POST' });
}

/**
 * Computes a deterministic 0-100 rubric score from hidden tests + viva defense.
 */
export function computeRubricScore({ passedCount = 0, totalCount = 5, vivaScore = 0 }) {
  const testWeight = totalCount > 0 ? (passedCount / totalCount) * 70 : 0;
  const vivaWeight = Math.min(30, Math.max(0, vivaScore));
  return Math.round(testWeight + vivaWeight);
}

export async function verifyProofApi(token) {
  return requestJson('/proof/verify', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

export async function fetchAdminUsersApi() {
  if (USE_MOCK_API) return [];
  return requestJson('/admin/users');
}

export async function updateUserRoleApi(userId, role) {
  if (USE_MOCK_API) throw new Error('Role provisioning requires the live backend.');
  return requestJson('/admin/users/role', { method: 'POST', body: JSON.stringify({ userId, role }) });
}

const MOCK_PROFILE_PREFIX = 'bc_candidate_profile_v1:';

export async function fetchCandidateProfileApi(profileKey = 'local') {
  if (USE_MOCK_API) {
    try {
      const raw = localStorage.getItem(MOCK_PROFILE_PREFIX + profileKey);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }
  return requestJson('/candidate/profile');
}

export async function saveCandidateProfileApi(profile, profileKey = 'local') {
  if (USE_MOCK_API) {
    const next = { ...profile, updatedAt: new Date().toISOString() };
    try {
      localStorage.setItem(MOCK_PROFILE_PREFIX + profileKey, JSON.stringify(next));
    } catch {}
    return next;
  }
  return requestJson('/candidate/profile', {
    method: 'PUT',
    body: JSON.stringify(profile),
  });
}

const MOCK_RECRUITER_PREFIX = 'bc_recruiter_profile_v1:';

export async function fetchRecruiterProfileApi(profileKey = 'local') {
  if (USE_MOCK_API) {
    try {
      const raw = localStorage.getItem(MOCK_RECRUITER_PREFIX + profileKey);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }
  return requestJson('/recruiter/profile');
}

export async function saveRecruiterProfileApi(profile, profileKey = 'local') {
  if (USE_MOCK_API) {
    const next = { ...profile, updatedAt: new Date().toISOString() };
    try {
      localStorage.setItem(MOCK_RECRUITER_PREFIX + profileKey, JSON.stringify(next));
    } catch {}
    return next;
  }
  return requestJson('/recruiter/profile', {
    method: 'PUT',
    body: JSON.stringify(profile),
  });
}

export async function generateProblemTwinApi({ rawProblem, companyTerms = [], targetRole = 'Backend Developer Intern', durationMinutes = 25 }) {
  if (USE_MOCK_API) {
    const terms = (companyTerms || []).map((t) => t.trim()).filter(Boolean);
    let sanitized = String(rawProblem || '').replace(/https?:\/\/\S+/g, '[INTERNAL-URL]');
    for (const term of terms) {
      sanitized = sanitized.replace(new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '[COMPANY-TERM]');
    }
    return {
      id: `task-twin-${Date.now().toString(36).slice(-4)}`,
      title: `Problem Twin: ${targetRole} Bugfix`,
      role: targetRole,
      durationMinutes,
      summary: `Sanitized workplace equivalent: ${sanitized.slice(0, 280)}`,
      starterCode: "import sys\n\ndef solve(line: str) -> str:\n    return '0'\n\nprint(solve(sys.stdin.read().strip()))\n",
      hiddenCases: [
        { stdin: '10, 20, -5\n', expectedOutput: '30' },
        { stdin: '\n', expectedOutput: '0' },
      ],
      redactedCount: terms.length,
      engine: 'mock-sanitizer',
    };
  }
  return requestJson('/tasks/problem-twin', {
    method: 'POST',
    body: JSON.stringify({ rawProblem, companyTerms, targetRole, durationMinutes }),
  });
}

export async function fetchTaskTwist(taskId = 'task-fastapi-001') {
  const defaultSpec = {
    taskId,
    twistTitle: {
      en: 'Live Challenge Twist: Add Tiered Discount Rule',
      hi: 'लाइव चैलेंज ट्विस्ट: डिस्काउंट नियम जोड़ें',
    },
    twistPrompt: {
      en: 'Modify `get_invoice_summary(user_id, discount_pct=0.0)` to apply `discount_pct` (0–100) to paid totals and average, reject out-of-range discounts, and preserve default `0.0` compatibility.',
      hi: '`get_invoice_summary(user_id, discount_pct=0.0)` में `discount_pct` (0–100) लागू करें और डिफ़ॉल्ट `0.0` व्यवहार सुरक्षित रखें।',
    },
  };
  if (USE_MOCK_API) return defaultSpec;
  return requestJson(`/tasks/${encodeURIComponent(taskId)}/twist`);
}

export async function runLiveTwist({ taskId = 'task-fastapi-001', code, telemetryLogs = {} }) {
  if (USE_MOCK_API) {
    await delay(180);
    const hasParam = /discount_pct/.test(code || '');
    const hasBounds = /<\s*0|>\s*100|discount_pct/.test(code || '');
    const results = [
      { id: 'tw1', name: 'Backward compatibility: omitted discount_pct defaults to 0.0', passed: Boolean(code && /get_invoice_summary/.test(code)), detail: 'Checked default signature compatibility' },
      { id: 'tw2', name: 'Applies discount_pct (10%) to paid totals', passed: hasParam, detail: hasParam ? 'Discount parameter detected' : 'Add discount_pct=0.0 parameter' },
      { id: 'tw3', name: 'Rejects out-of-range discount_pct (<0 or >100)', passed: hasParam && hasBounds, detail: hasBounds ? 'Range validation detected' : 'Validate 0 <= discount_pct <= 100' },
    ];
    return {
      taskId,
      ...(await fetchTaskTwist(taskId)),
      passedCount: results.filter((r) => r.passed).length,
      totalCount: results.length,
      results,
      engine: 'mock-twist',
      evaluatedAt: new Date().toISOString(),
    };
  }
  return requestJson('/submissions/twist', {
    method: 'POST',
    body: JSON.stringify({ taskId, code, telemetryLogs }),
  });
}

export const TEACHBACK_ENABLED = !USE_MOCK_API && ENV.teachbackEnabled;
function teachbackRequest(path, body, signal) {
  return withRequestDeadline(abortSignal => requestJson('/teachback' + path, {
    ...(body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }),
    signal: abortSignal,
  }), 110000, signal);
}
export const getTeachback = (id, signal) => teachbackRequest('/submissions/' + encodeURIComponent(id), undefined, signal);
export const startTeachback = (id, signal) => teachbackRequest('/submissions/' + encodeURIComponent(id) + '/start', {}, signal);
export const answerTeachback = (id, version, answer, signal, details = {}) => teachbackRequest('/submissions/' + encodeURIComponent(id) + '/answer', { version, answer, ...details }, signal);
export const predictTeachback = (id, version, prediction, signal) => teachbackRequest('/submissions/' + encodeURIComponent(id) + '/predict', { version, prediction }, signal);
export const reviewTeachback = (id, body, signal, roundId) => withRequestDeadline(s => requestJson('/teachback/published/' + encodeURIComponent(id) + '/review' + roundQuery(roundId), {method:'PATCH', body:JSON.stringify(body), signal:s}), 30000, signal);
export const getPublishedTeachback = (id, signal, roundId) => teachbackRequest('/published/' + encodeURIComponent(id) + roundQuery(roundId), undefined, signal);
export const verifyTeachback = (token, signal) => teachbackRequest('/verify', { token }, signal);

// Private recruitment workflow: never fall back to mock records or cached applications.
const jobPath = id => encodeURIComponent(id);
export const listJobs = signal => requestJson('/jobs', { signal, cache: 'no-store' });
export const listMyApplications = signal => requestJson('/candidate/applications', { signal, cache: 'no-store' });
export const applyForJob = (id, signal) => requestJson('/jobs/' + jobPath(id) + '/apply', { method: 'POST', signal, cache: 'no-store' });
export const listRecruiterJobs = signal => requestJson('/recruiter/jobs', { signal, cache: 'no-store' });
export const postJob = (job, signal) => requestJson('/recruiter/jobs', { method: 'POST', body: JSON.stringify(job), signal, cache: 'no-store' });
export const closeJob = (id, signal) => requestJson('/recruiter/jobs/' + jobPath(id) + '/close', { method: 'POST', signal, cache: 'no-store' });
export const fetchJobPipeline = (id, signal) => requestJson('/recruiter/jobs/' + jobPath(id) + '/pipeline', { signal, cache: 'no-store' });
