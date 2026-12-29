// Async API layer: uses local synthetic mockData when VITE_USE_MOCK_API=true,
// or delegates to the FastAPI + Supabase backend when VITE_USE_MOCK_API=false.

import { CANDIDATES, SHORTLIST_CUTOFF, TASK_BRIEF, VIVA_QUESTIONS } from './mockData.js';
import { ENV } from './env.js';
import { supabase } from './supabaseClient.js';

export const API_BASE_URL = ENV.apiBaseUrl;
export const USE_MOCK_API = ENV.useMockApi;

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
    throw new Error(body.detail || `Backend error (${res.status})`);
  }
  return res.json();
}

export async function fetchTasks() {
  if (!USE_MOCK_API) {
    return requestJson('/tasks');
  }
  await delay(60);
  return [TASK_BRIEF];
}

export async function createTaskApi(payload) {
  if (USE_MOCK_API) return payload;
  return requestJson('/tasks', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchTaskBrief(taskId = 'task-fastapi-001') {
  if (!USE_MOCK_API) {
    return requestJson(`/tasks/${encodeURIComponent(taskId)}`);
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

export async function fetchVivaQuestions(submissionId = null) {
  if (!USE_MOCK_API) {
    const qs = submissionId ? `?submissionId=${encodeURIComponent(submissionId)}` : '';
    return requestJson(`/viva/questions${qs}`);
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

export async function fetchWorkflowState() {
  if (USE_MOCK_API) return null;
  return requestJson('/state');
}

/**
 * Runs hidden unit tests against the candidate's Python FastAPI code.
 * Calls FastAPI subprocess evaluator when VITE_USE_MOCK_API=false.
 */
export async function runHiddenTests({ taskId, code, telemetryLogs, candidateId = 'BC-104' }) {
  if (!USE_MOCK_API) {
    return requestJson('/submissions/run', {
      method: 'POST',
      body: JSON.stringify({ taskId, candidateId, code, telemetryLogs }),
    });
  }

  await delay(650);

  const normalized = code || '';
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
      passed: hasSchemaKeys && /round\s*\(/.test(normalized),
      detail:
        hasSchemaKeys && /round\s*\(/.test(normalized)
          ? 'All 4 required keys present with 2-decimal rounding'
          : 'Ensure all schema keys exist and currency values use round(..., 2)',
    },
  ];

  const passedCount = results.filter((t) => t.passed).length;
  const flaggedPastes = telemetryLogs?.flaggedPastes || 0;

  return {
    taskId,
    submittedAt: new Date().toISOString(),
    passedCount,
    totalCount: results.length,
    results,
    trustSignal: flaggedPastes > 0 ? 'flagged' : 'verified',
    submissionId: `SUB-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
  };
}

export async function submitVivaApi(payload) {
  if (USE_MOCK_API) return null;
  return requestJson('/viva/submit', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function publishLiveCandidateApi(payload) {
  if (USE_MOCK_API) return null;
  return requestJson('/candidates/publish-live', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateReviewerDecisionApi(candidateId, status, note) {
  if (USE_MOCK_API) return null;
  return requestJson(`/reviewer/candidates/${encodeURIComponent(candidateId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status, note }),
  });
}

export async function updateCutoffApi(cutoff) {
  if (USE_MOCK_API) return null;
  return requestJson('/recruiter/cutoff', {
    method: 'PATCH',
    body: JSON.stringify({ cutoff }),
  });
}

export async function lockScoresApi() {
  if (USE_MOCK_API) return null;
  return requestJson('/recruiter/lock-scores', { method: 'POST' });
}

export async function revealIdentitiesApi(reason) {
  if (USE_MOCK_API) return null;
  return requestJson('/recruiter/reveal', {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export async function resetDemoApi() {
  if (USE_MOCK_API) return null;
  return requestJson('/demo/reset', { method: 'POST' });
}

export async function fetchAdminUsersApi() {
  if (USE_MOCK_API) return [];
  return requestJson('/admin/users');
}

export async function updateUserRoleApi(userId, role) {
  if (USE_MOCK_API) return { id: userId, role };
  return requestJson('/admin/users/role', {
    method: 'POST',
    body: JSON.stringify({ userId, role }),
  });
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
