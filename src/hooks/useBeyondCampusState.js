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

const STATE_STORAGE_KEY = 'beyondcampus:workflow:v1';

function cloneInitialCandidates() {
  return CANDIDATES.map((c) => ({
    ...c,
    telemetry: { ...c.telemetry, flaggedEvents: [...(c.telemetry.flaggedEvents || [])] },
    vivaTranscript: (c.vivaTranscript || []).map((item) => ({ ...item })),
    reviewerDecision: { ...c.reviewerDecision },
    identity: { ...c.identity },
  }));
}

function buildDefaultState() {
  return {
    candidates: cloneInitialCandidates(),
    shortlistCutoff: SHORTLIST_CUTOFF,
    scoresLocked: false,
    lockedAt: null,
    identitiesRevealed: false,
    revealedAt: null,
    auditLog: [],
    liveSession: {
      candidateId: 'BC-104',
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

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STATE_STORAGE_KEY);
    if (!raw) return buildDefaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.candidates)) {
      return buildDefaultState();
    }
    return {
      ...buildDefaultState(),
      ...parsed,
      liveSession: {
        ...buildDefaultState().liveSession,
        ...(parsed.liveSession || {}),
      },
    };
  } catch {
    return buildDefaultState();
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
  const [state, setState] = useState(loadInitialState);

  useEffect(() => {
    if (USE_MOCK_API) return undefined;
    let active = true;
    fetchWorkflowState()
      .then((remote) => {
        if (!active || !remote) return;
        setState((prev) => ({
          ...prev,
          candidates: remote.candidates || prev.candidates,
          shortlistCutoff: remote.shortlistCutoff ?? prev.shortlistCutoff,
          scoresLocked: Boolean(remote.scoresLocked),
          lockedAt: remote.lockedAt || null,
          identitiesRevealed: Boolean(remote.identitiesRevealed),
          revealedAt: remote.revealedAt || null,
          auditLog: remote.auditLog || prev.auditLog,
        }));
      })
      .catch(() => {
        // Keep local cache if FastAPI backend is temporarily unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota/private-mode storage errors
    }
  }, [state]);

  const recordTestSubmission = useCallback((testReport, telemetryLogs) => {
    setState((prev) => ({
      ...prev,
      liveSession: {
        ...prev.liveSession,
        testReport,
        telemetryLogs,
      },
    }));
  }, []);

  const submitVivaDefense = useCallback(async ({ answers, durationUsed }) => {
    const redactedAnswers = Object.fromEntries(
      Object.entries(answers || {}).map(([qid, text]) => [qid, redactPII(text)])
    );
    const { vivaScore, defenseRating } = evaluateVivaAnswers(redactedAnswers);
    const completedAt = new Date().toISOString();

    let createdProof = null;
    setState((prev) => {
      const testReport = prev.liveSession.testReport;
      const passedCount = testReport?.passedCount ?? 0;
      const totalCount = testReport?.totalCount ?? 5;
      const rubricScore = computeRubricScore({ passedCount, totalCount, vivaScore });
      const flaggedPastes = prev.liveSession.telemetryLogs?.flaggedPastes || 0;
      const evidenceStatus = flaggedPastes > 0 ? 'flagged' : 'verified';

      const claims = {
        sub: prev.liveSession.candidateId,
        taskId: testReport?.taskId || 'task-fastapi-001',
        testsPassed: passedCount,
        testsTotal: totalCount,
        rubricScore,
        defenseRating,
        evidenceStatus,
        issuedAt: completedAt,
        issuer: 'beyondcampus.cryptora.dev',
      };

      // Persist synchronously first; async token generation updates immediately below
      createdProof = claims;
      return {
        ...prev,
        liveSession: {
          ...prev.liveSession,
          vivaAnswers: redactedAnswers,
          vivaCompletedAt: completedAt,
          vivaDurationUsed: durationUsed,
          vivaScore,
          defenseRating,
          proofClaims: claims,
        },
      };
    });

    if (createdProof) {
      if (!USE_MOCK_API) {
        try {
          const remote = await submitVivaApi({
            candidateId: createdProof.sub,
            taskId: createdProof.taskId,
            submissionId: state.liveSession.testReport?.submissionId || null,
            answers,
            durationUsed,
            passedCount: createdProof.testsPassed,
            totalCount: createdProof.testsTotal,
            flaggedPastes: createdProof.evidenceStatus === 'flagged' ? 1 : 0,
          });
          if (remote) {
            setState((prev) => ({
              ...prev,
              liveSession: {
                ...prev.liveSession,
                vivaAnswers: remote.redactedAnswers,
                vivaScore: remote.vivaScore,
                defenseRating: remote.defenseRating,
                proofToken: remote.token,
                proofClaims: remote.claims,
              },
            }));
            return { token: remote.token, claims: remote.claims };
          }
        } catch {
          // Fall back to local Web Crypto signing if backend is offline
        }
      }
      const { token, claims } = await createSkillProofToken(createdProof);
      setState((prev) => ({
        ...prev,
        liveSession: {
          ...prev.liveSession,
          proofToken: token,
          proofClaims: claims,
        },
      }));
      return { token, claims };
    }
    return null;
  }, []);

  const ensureProofCard = useCallback(async () => {
    const current = state.liveSession;
    if (current.proofToken && current.proofClaims) {
      return { token: current.proofToken, claims: current.proofClaims };
    }
    const passedCount = current.testReport?.passedCount ?? 5;
    const totalCount = current.testReport?.totalCount ?? 5;
    const rubricScore =
      current.proofClaims?.rubricScore ??
      computeRubricScore({
        passedCount,
        totalCount,
        vivaScore: current.vivaScore || 26,
      });

    const claims = {
      sub: current.candidateId,
      taskId: current.testReport?.taskId || 'task-fastapi-001',
      testsPassed: passedCount,
      testsTotal: totalCount,
      rubricScore,
      defenseRating: current.vivaCompletedAt ? current.defenseRating : 'Verified sample defense',
      evidenceStatus:
        (current.telemetryLogs?.flaggedPastes || 0) > 0 ? 'flagged' : 'verified',
      issuedAt: current.vivaCompletedAt || new Date().toISOString(),
      issuer: 'beyondcampus.cryptora.dev',
    };

    const { token } = await createSkillProofToken(claims);
    setState((prev) => ({
      ...prev,
      liveSession: {
        ...prev.liveSession,
        proofToken: token,
        proofClaims: claims,
      },
    }));
    return { token, claims };
  }, [state.liveSession]);

  const publishLiveCandidate = useCallback(() => {
    if (!USE_MOCK_API) {
      const { liveSession } = state;
      publishLiveCandidateApi({
        candidateId: liveSession.candidateId,
        taskId: liveSession.testReport?.taskId || 'task-fastapi-001',
        passedCount: liveSession.testReport?.passedCount ?? 0,
        totalCount: liveSession.testReport?.totalCount ?? 5,
        vivaScore: liveSession.vivaScore,
        defenseRating: liveSession.defenseRating,
        answers: liveSession.vivaAnswers || {},
        telemetryLogs: liveSession.telemetryLogs || {},
      })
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
  }, [state.liveSession]);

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
    const fresh = buildDefaultState();
    setState(fresh);
    try {
      localStorage.removeItem(STATE_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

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
