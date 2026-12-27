// Thin async API layer backed by mockData.js
// Swap the bodies below with fetch() calls to your FastAPI backend when ready.

import { CANDIDATES, SHORTLIST_CUTOFF, TASK_BRIEF, VIVA_QUESTIONS } from './mockData';

// const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

const delay = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms));

export async function fetchTaskBrief(taskId = 'task-fastapi-001') {
  // FastAPI placeholder: GET ${API_BASE_URL}/tasks/${taskId}
  await delay(80);
  if (taskId === TASK_BRIEF.id) return TASK_BRIEF;
  return TASK_BRIEF;
}

export async function fetchCandidates() {
  // FastAPI placeholder: GET ${API_BASE_URL}/recruiter/blind-shortlist
  await delay(100);
  return CANDIDATES;
}

export async function fetchVivaQuestions() {
  // FastAPI placeholder: GET ${API_BASE_URL}/viva/questions
  await delay(80);
  return VIVA_QUESTIONS;
}

export async function fetchShortlistCutoff() {
  await delay(40);
  return SHORTLIST_CUTOFF;
}

/**
 * Simulates Judge0 hidden unit tests against the candidate's Python FastAPI code.
 * FastAPI placeholder: POST ${API_BASE_URL}/submissions/run
 */
export async function runHiddenTests({ taskId, code, telemetryLogs }) {
  await delay(650);

  const normalized = code || '';
  const has404Check =
    /HTTPException\s*\(/.test(normalized) &&
    /404/.test(normalized) &&
    /(not in|get\()/.test(normalized);
  const filtersPaid =
    /["']paid["']/.test(normalized) && /status/.test(normalized);
  const guardsZeroDiv =
    /(if\s+\w+\s+else\s+0|len\([^)]+\)\s*==\s*0|if\s+not\s+\w+|max\()/.test(
      normalized
    );
  const hasSchemaKeys =
    /["']user_id["']/.test(normalized) &&
    /["']paid_count["']/.test(normalized) &&
    /["']total_paid["']/.test(normalized) &&
    /["']average_invoice["']/.test(normalized);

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
      detail: guardsZeroDiv
        ? 'Zero-division guard returned average_invoice=0.0'
        : 'Division by zero raised when invoice list is empty',
    },
    {
      id: 't4',
      name: 'User with only refunded invoices',
      passed: filtersPaid && guardsZeroDiv,
      detail:
        filtersPaid && guardsZeroDiv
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
