import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { CANDIDATES, SHORTLIST_CUTOFF } from '../services/mockData';
import {
  USE_MOCK_API,
  computeRubricScore,
  fetchWorkflowState,
  lockScoresApi,
  publishLiveCandidateApi,
  resetDemoApi,
  revealIdentitiesApi,
  submitVivaApi,
  updateCutoffApi,
  updateReviewerDecisionApi,
} from '../services/api';
import { createSkillProofToken, redactPII } from '../services/proof';
import { useAuth } from '../context/AuthContext';

const LEGACY_STATE_KEY = 'beyondcampus:workflow:v1';
const STATE_KEY_PREFIX = 'beyondcampus:workflow:v2:';

function cloneInitialCandidates() {
  return CANDIDATES.map((c) => ({
    ...c,
    telemetry: { ...c.telemetry, flaggedEvents: [...(c.telemetry.flaggedEvents || [])] },
    vivaTranscript: (c.vivaTranscript || []).map((item) => ({ ...item })),
    reviewerDecision: { ...c.reviewerDecision },
    identity: { ...c.identity },
  }));
}

function buildDefaultState(role = null, candidateId = 'BC-104') {
  const allowDemoCohort = USE_MOCK_API && (role === 'recruiter' || role === 'reviewer' || role === 'admin');
  return {
    candidates: allowDemoCohort ? cloneInitialCandidates() : [],
    shortlistCutoff: SHORTLIST_CUTOFF,
    scoresLocked: false,
    lockedAt: null,
    identitiesRevealed: false,
    revealedAt: null,
    auditLog: [],
    liveSession: {
      candidateId: candidateId || 'BC-104',
      testReport: null,
      telemetryLogs: null,
      vivaAnswers: {},
      vivaCompletedAt: null,
      vivaDurationUsed: 0,
      vivaScore: 0,
      defenseRating: 'Pending defense',
      proofToken: null,
      proofClaims: null,
      publishedToReview: false,
    },
  };
}

function getScopeStorageKey(scopeKey) {
  return scopeKey ? `${STATE_KEY_PREFIX}${scopeKey}` : null;
}

function loadScopedState(scopeKey, role = null, candidateId = 'BC-104') {
  try {
    // Clear legacy unscoped state so another account on this browser cannot inherit peer data
    localStorage.removeItem(LEGACY_STATE_KEY);
    const key = getScopeStorageKey(scopeKey);
    if (!key) return buildDefaultState(role, candidateId);
    const raw = localStorage.getItem(key);
    if (!raw) return buildDefaultState(role, candidateId);
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.candidates)) {
      return buildDefaultState(role, candidateId);
    }
    const base = buildDefaultState(role, candidateId);
    const isCandidateOrLive = !USE_MOCK_API || role === 'candidate';
    const filteredCandidates =
      role === 'candidate'
        ? parsed.candidates.filter((c) => c?.id === candidateId)
        : isCandidateOrLive
        ? []
        : parsed.candidates;
    return {
      ...base,
      ...parsed,
      candidates: filteredCandidates,
      auditLog: role === 'candidate' ? [] : parsed.auditLog || base.auditLog,
      liveSession: {
        ...base.liveSession,
        ...(parsed.liveSession || {}),
        candidateId: parsed.liveSession?.candidateId || candidateId || 'BC-104',
      },
    };
  } catch {
    return buildDefaultState(role, candidateId);
  }
}

function evaluateVivaAnswers(answers = {}) {
  const q1 = (answers['vq-1'] || '').toLowerCase();
  const q2 = (answers['vq-2'] || '').toLowerCase();

  let score = 0;
  if (q1.length >= 25) score += 6;
  if (/keyerror|httpexception|404|500|not in/.test(q1)) score += 9;
  if (q2.length >= 25) score += 6;
  if (/paid|refund|empty|zero|0\.0|len\(/.test(q2)) score += 9;

  const clamped = Math.min(30, score);
  const rating =
    clamped >= 22
      ? 'Strong defense'
      : clamped >= 12
      ? 'Adequate defense'
      : 'Needs clarification';

  return { vivaScore: clamped, defenseRating: rating };
}

function recomputeDecisionLabel(candidate, cutoff) {
  if (candidate.evidenceStatus === 'flagged') {
    return 'Flag upheld; disqualified';
  }
  const qualifies = candidate.rubricScore >= cutoff;
  if (candidate.evidenceStatus === 'cleared') {
    return qualifies ? 'Cleared & shortlisted' : 'Cleared; not shortlisted';
  }
  return qualifies ? 'Shortlisted' : 'Not shortlisted';
}

const BeyondCampusContext = createContext(null);

export function BeyondCampusProvider({ children }) {
  const { session } = useAuth();
  const scopeKey = session?.userId || session?.id || null;
  const activeRole = session?.role || null;
  const activeCandidateId = session?.role === 'candidate' ? session?.id || 'BC-104' : 'BC-104';

  const [state, setState] = useState(() => loadScopedState(scopeKey, activeRole, activeCandidateId));

  // Reset workflow state whenever the signed-in user changes or signs out
  useEffect(() => {
    setState(loadScopedState(scopeKey, activeRole, activeCandidateId));
  }, [scopeKey, activeRole, activeCandidateId]);

  useEffect(() => {
    if (USE_MOCK_API || !session?.accessToken) return undefined;
    let active = true;
    fetchWorkflowState()
      .then((remote) => {
        if (!active || !remote) return;
        setState((prev) => ({
          ...prev,
          candidates: remote.candidates || [],
          shortlistCutoff: remote.shortlistCutoff ?? prev.shortlistCutoff,
          scoresLocked: Boolean(remote.scoresLocked),
          lockedAt: remote.lockedAt || null,
          identitiesRevealed: Boolean(remote.identitiesRevealed),
          revealedAt: remote.revealedAt || null,
          auditLog: remote.auditLog || [],
        }));
      })
      .catch(() => {
        // Keep local scoped state if FastAPI backend is temporarily unreachable
      });
    return () => {
      active = false;
    };
  }, [session?.accessToken, scopeKey]);

  useEffect(() => {
    const key = getScopeStorageKey(scopeKey);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // Ignore quota/private-mode storage errors
    }
  }, [state, scopeKey]);

  const recordTestSubmission = useCallback((testReport, telemetryLogs) => {
    setState((prev) => ({
      ...prev,
      liveSession: {
        ...prev.liveSession,
        testReport,
        telemetryLogs,
        vivaAnswers: {},
        vivaCompletedAt: null,
        vivaScore: 0,
        defenseRating: 'Pending defense',
        proofToken: null,
        proofClaims: null,
        publishedToReview: false,
      },
    }));
  }, []);

  const submitVivaDefense = useCallback(async ({ answers, durationUsed }) => {
    const report = state.liveSession.testReport;
    if (!report?.submissionId) throw new Error('Run the coding assessment before submitting your viva.');
    const redactedAnswers = Object.fromEntries(
      Object.entries(answers || {}).map(([qid, text]) => [qid, redactPII(text)])
    );
    const completedAt = new Date().toISOString();
    let result;
    if (!USE_MOCK_API) {
      // A failed server request must never create a locally verified credential.
      result = await submitVivaApi({
        submissionId: report.submissionId,
        answers: redactedAnswers,
        durationUsed,
      });
    } else {
      const { vivaScore, defenseRating } = evaluateVivaAnswers(redactedAnswers);
      const claims = {
        sub: state.liveSession.candidateId,
        submissionId: report.submissionId,
        taskId: report.taskId,
        testsPassed: report.passedCount,
        testsTotal: report.totalCount,
        rubricScore: computeRubricScore({ passedCount: report.passedCount, totalCount: report.totalCount, vivaScore }),
        defenseRating,
        evidenceStatus: report.trustSignal,
        issuedAt: completedAt,
        issuer: 'beyondcampus.demo',
        simulated: true,
      };
      result = { ...await createSkillProofToken(claims), vivaScore, defenseRating, redactedAnswers };
    }
    setState((prev) => {
      if (prev.liveSession.testReport?.submissionId !== report.submissionId) return prev;
      return {
        ...prev,
        liveSession: {
          ...prev.liveSession,
          candidateId: result.claims.sub,
          vivaAnswers: result.redactedAnswers,
          vivaCompletedAt: completedAt,
          vivaDurationUsed: durationUsed,
          vivaScore: result.vivaScore,
          defenseRating: result.defenseRating,
          proofToken: result.token,
          proofClaims: result.claims,
          publishedToReview: false,
        },
      };
    });
    return result;
  }, [state.liveSession]);

  const ensureProofCard = useCallback(async () => {
    const current = state.liveSession;
    if (current.proofToken && current.proofClaims?.submissionId === current.testReport?.submissionId
        && (USE_MOCK_API || !current.proofClaims?.simulated)) {
      return { token: current.proofToken, claims: current.proofClaims };
    }
    return null;
  }, [state.liveSession]);

  const publishLiveCandidate = useCallback(async () => {
    const { liveSession } = state;
    if (!liveSession.proofToken || !liveSession.testReport?.submissionId) {
      throw new Error('Complete the assessment and viva before publishing.');
    }
    if (!USE_MOCK_API) {
      await publishLiveCandidateApi({ submissionId: liveSession.testReport.submissionId });
      const remote = await fetchWorkflowState();
      setState((prev) => ({
        ...prev,
        candidates: remote?.candidates || prev.candidates,
        auditLog: remote?.auditLog || prev.auditLog,
        liveSession: { ...prev.liveSession, publishedToReview: true },
      }));
      return;
    }
    setState((prev) => {
      if (prev.scoresLocked) return prev;
      const { liveSession, shortlistCutoff } = prev;
      const passedCount = liveSession.testReport?.passedCount ?? 0;
      const totalCount = liveSession.testReport?.totalCount ?? 5;
      const rubricScore =
        liveSession.proofClaims?.rubricScore ??
        computeRubricScore({
          passedCount,
          totalCount,
          vivaScore: liveSession.vivaScore,
        });
      const flaggedPastes = liveSession.telemetryLogs?.flaggedPastes || 0;
      const evidenceStatus = flaggedPastes > 0 ? 'flagged' : 'verified';

      const newCandidate = {
        id: liveSession.candidateId,
        label: 'Candidate D (Live)',
        taskId: liveSession.testReport?.taskId || 'task-fastapi-001',
        testsPassed: passedCount,
        testsTotal: totalCount,
        rubricScore,
        vivaSummary:
          Object.values(liveSession.vivaAnswers || {}).filter(Boolean).join(' ') ||
          'Live workspace submission published for blind review.',
        defenseRating: liveSession.defenseRating,
        evidenceStatus,
        telemetry: {
          keystrokesTotal: liveSession.telemetryLogs?.totalEdits || 0,
          pasteBursts: liveSession.telemetryLogs?.pasteEvents?.length || 0,
          maxPasteLength: Math.max(
            0,
            ...(liveSession.telemetryLogs?.pasteEvents || []).map((e) => e.chars || 0)
          ),
          tabSwitches: liveSession.telemetryLogs?.tabSwitches || 0,
          editCadence: (liveSession.telemetryLogs?.windowHistory || []).map((w) => w.count),
          flaggedEvents: (liveSession.telemetryLogs?.pasteEvents || [])
            .filter((e) => e.flagged)
            .map((e) => ({
              id: e.id,
              type: 'paste_burst',
              chars: e.chars,
              timestamp: e.timestamp,
              flagged: true,
              reason: `Paste length (${e.chars} chars) exceeded 40-char threshold`,
            })),
        },
        vivaTranscript: [
          {
            q: 'Why did the original endpoint return HTTP 500 instead of 404?',
            a: redactPII(liveSession.vivaAnswers?.['vq-1'] || 'No response recorded.'),
          },
          {
            q: 'What happens if a user only has "refunded" invoices?',
            a: redactPII(liveSession.vivaAnswers?.['vq-2'] || 'No response recorded.'),
          },
        ],
        reviewerDecision: {
          status: evidenceStatus,
          note:
            evidenceStatus === 'flagged'
              ? 'Auto-flagged for paste burst (>40 chars). Pending human review.'
              : 'Live submission passed telemetry checks. Ready for review.',
          reviewedAt: new Date().toISOString(),
        },
        resumeBaseline: 'Not shortlisted',
        blindShortlist:
          rubricScore >= shortlistCutoff && evidenceStatus !== 'flagged'
            ? 'Shortlisted'
            : 'Not shortlisted',
        blindRank: 4,
        shortlisted: rubricScore >= shortlistCutoff && evidenceStatus !== 'flagged',
        identity: {
          realName: 'Live Demo Candidate',
          college: 'Tier-3 District Engineering College',
          collegeTier: 'Unranked',
          cgpa: '7.6 / 10',
        },
      };

      const others = prev.candidates.filter((c) => c.id !== newCandidate.id);
      return {
        ...prev,
        candidates: [...others, newCandidate],
        liveSession: {
          ...liveSession,
          publishedToReview: true,
        },
      };
    });
  }, [state]);

  const updateReviewerDecision = useCallback((candidateId, status, note) => {
    if (!USE_MOCK_API) {
      updateReviewerDecisionApi(candidateId, status, note)
        .then(() => fetchWorkflowState())
        .then((remote) => {
          if (!remote) return;
          setState((prev) => ({
            ...prev,
            candidates: remote.candidates || prev.candidates,
            auditLog: remote.auditLog || prev.auditLog,
          }));
        })
        .catch(() => {});
    }
    setState((prev) => {
      if (prev.scoresLocked) return prev;
      const now = new Date().toISOString();
      const updated = prev.candidates.map((c) => {
        if (c.id !== candidateId) return c;
        const nextCandidate = {
          ...c,
          evidenceStatus: status,
          reviewerDecision: {
            status,
            note: note?.trim() || c.reviewerDecision.note,
            reviewedAt: now,
          },
        };
        const decisionLabel = recomputeDecisionLabel(nextCandidate, prev.shortlistCutoff);
        return {
          ...nextCandidate,
          shortlisted: status !== 'flagged' && nextCandidate.rubricScore >= prev.shortlistCutoff,
          blindShortlist:
            c.id === 'BC-101' && status !== 'flagged' && nextCandidate.rubricScore >= prev.shortlistCutoff
              ? '#1 Shortlisted'
              : decisionLabel,
        };
      });

      return {
        ...prev,
        candidates: updated,
        auditLog: [
          {
            id: `aud-${Date.now()}`,
            action: `Reviewer set ${candidateId} -> ${status.toUpperCase()}`,
            timestamp: now,
          },
          ...prev.auditLog,
        ].slice(0, 20),
      };
    });
  }, []);

  const setShortlistCutoff = useCallback((cutoff) => {
    if (!USE_MOCK_API) {
      updateCutoffApi(cutoff).catch(() => {});
    }
    setState((prev) => {
      if (prev.scoresLocked) return prev;
      const nextCutoff = Math.min(95, Math.max(40, Number(cutoff) || SHORTLIST_CUTOFF));
      const updated = prev.candidates.map((c) => {
        const shortlisted = c.evidenceStatus !== 'flagged' && c.rubricScore >= nextCutoff;
        const decisionLabel = recomputeDecisionLabel(c, nextCutoff);
        return {
          ...c,
          shortlisted,
          blindShortlist:
            c.id === 'BC-101' && shortlisted ? '#1 Shortlisted' : decisionLabel,
        };
      });
      return {
        ...prev,
        shortlistCutoff: nextCutoff,
        candidates: updated,
      };
    });
  }, []);

  const lockScores = useCallback(() => {
    if (!USE_MOCK_API) {
      lockScoresApi()
        .then(() => fetchWorkflowState())
        .then((remote) => {
          if (!remote) return;
          setState((prev) => ({
            ...prev,
            scoresLocked: Boolean(remote.scoresLocked),
            lockedAt: remote.lockedAt || prev.lockedAt,
            auditLog: remote.auditLog || prev.auditLog,
          }));
        })
        .catch(() => {});
    }
    setState((prev) => {
      if (prev.scoresLocked) return prev;
      const now = new Date().toISOString();
      return {
        ...prev,
        scoresLocked: true,
        lockedAt: now,
        auditLog: [
          {
            id: `aud-${Date.now()}`,
            action: 'Blind scores & rankings cryptographically locked',
            timestamp: now,
          },
          ...prev.auditLog,
        ].slice(0, 20),
      };
    });
  }, []);

  const revealIdentities = useCallback((reason = 'Final shortlist review') => {
    if (!USE_MOCK_API) {
      revealIdentitiesApi(reason)
        .then((remote) => {
          if (!remote) return;
          setState((prev) => ({
            ...prev,
            identitiesRevealed: Boolean(remote.identitiesRevealed),
            revealedAt: remote.revealedAt || prev.revealedAt,
            candidates: remote.candidates || prev.candidates,
            auditLog: remote.auditLog || prev.auditLog,
          }));
        })
        .catch(() => {});
    }
    setState((prev) => {
      if (!prev.scoresLocked || prev.identitiesRevealed) return prev;
      const now = new Date().toISOString();
      return {
        ...prev,
        identitiesRevealed: true,
        revealedAt: now,
        auditLog: [
          {
            id: `aud-${Date.now()}`,
            action: `Reveal Gate unlocked (${reason})`,
            timestamp: now,
          },
          ...prev.auditLog,
        ].slice(0, 20),
      };
    });
  }, []);

  const resetDemoWorkflow = useCallback(() => {
    if (!USE_MOCK_API) {
      resetDemoApi().catch(() => {});
    }
    const fresh = buildDefaultState(activeRole, activeCandidateId);
    setState(fresh);
    try {
      const key = getScopeStorageKey(scopeKey);
      if (key) localStorage.removeItem(key);
      localStorage.removeItem(LEGACY_STATE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, [scopeKey, activeRole, activeCandidateId]);

  const value = useMemo(
    () => ({
      ...state,
      recordTestSubmission,
      submitVivaDefense,
      ensureProofCard,
      publishLiveCandidate,
      updateReviewerDecision,
      setShortlistCutoff,
      lockScores,
      revealIdentities,
      resetDemoWorkflow,
    }),
    [
      state,
      recordTestSubmission,
      submitVivaDefense,
      ensureProofCard,
      publishLiveCandidate,
      updateReviewerDecision,
      setShortlistCutoff,
      lockScores,
      revealIdentities,
      resetDemoWorkflow,
    ]
  );

  return createElement(BeyondCampusContext.Provider, { value }, children);
}

export function useBeyondCampus() {
  const ctx = useContext(BeyondCampusContext);
  if (!ctx) {
    throw new Error('useBeyondCampus must be used inside <BeyondCampusProvider>');
  }
  return ctx;
}
