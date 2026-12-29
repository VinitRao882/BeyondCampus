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
  revealIdentitiesApi,
  relockIdentitiesApi,
  submitVivaApi,
  updateCutoffApi,
  updateReviewerDecisionApi,
} from '../services/api';
import { createSkillProofToken, redactPII } from '../services/proof';
import { accountKey, canReview, isReviewer, demoClaims, demoIdentity, relockState } from '../services/workflowRules';
import { useAuth } from '../context/AuthContext';

const STATE_STORAGE_KEY = 'beyondcampus:workflow:v2';
const LIVE_PREFIX = 'beyondcampus:assessment:v2:';

function cloneInitialCandidates() {
  return CANDIDATES.map((c) => ({
    ...c,
    telemetry: { ...c.telemetry, flaggedEvents: [...(c.telemetry.flaggedEvents || [])] },
    vivaTranscript: (c.vivaTranscript || []).map((item) => ({ ...item })),
    reviewerDecision: { ...c.reviewerDecision },
    identity: { ...c.identity },
  }));
}

function buildDefaultState(candidateId = null) {
  return {
    candidates: USE_MOCK_API ? cloneInitialCandidates() : [],
    shortlistCutoff: SHORTLIST_CUTOFF,
    scoresLocked: false,
    lockedAt: null,
    identitiesRevealed: false,
    revealedAt: null,
    auditLog: [],
    liveSession: {
      candidateId,
      taskId: 'task-fastapi-001',
      code: '',
      vivaResult: null,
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

function loadInitialState(session) {
  const fresh = buildDefaultState(session?.role === 'candidate' ? session.id : null);
  try {
    const cohort = USE_MOCK_API ? JSON.parse(localStorage.getItem(STATE_STORAGE_KEY) || 'null') : null;
    const owner = accountKey(session);
    const saved = owner ? JSON.parse(localStorage.getItem(LIVE_PREFIX + owner) || 'null') : null;
    return { ...fresh, ...(cohort || {}), liveSession: saved?.candidateId === fresh.liveSession.candidateId
      ? { ...fresh.liveSession, ...saved } : fresh.liveSession };
  } catch { return fresh; }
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
    return 'Flagged — human review required';
  }
  const qualifies = candidate.rubricScore >= cutoff;
  if (candidate.evidenceStatus === 'cleared') {
    return qualifies ? 'Cleared & shortlisted' : 'Cleared; not shortlisted';
  }
  return qualifies ? 'Shortlisted' : 'Not shortlisted';
}

const BeyondCampusContext = createContext(null);

export function BeyondCampusProvider({ children }) {
  const { session, isSupabaseAuth } = useAuth();
  return createElement(
    WorkflowProvider,
    {
      key: session ? session.role + ':' + (accountKey(session) || session.id) : 'signed-out',
      session,
      isSupabaseAuth,
    },
    children
  );
}
function WorkflowProvider({ children, session, isSupabaseAuth }) {
  const [state, setState] = useState(() => loadInitialState(session));
  const [workflowError, setWorkflowError] = useState('');

  useEffect(() => {
    // Load backend state for both Supabase JWT sessions and local FastAPI SQLite demo sessions.
    if (USE_MOCK_API || !session || (isSupabaseAuth && !session?.accessToken)) return undefined;
    let active = true;
    fetchWorkflowState()
      .then((remote) => {
        if (!active || !remote) return;
        setWorkflowError('');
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
      .catch(error => { if (active) setWorkflowError(error.message || "Unable to load backend state"); });
    return () => {
      active = false;
    };
  }, [session, isSupabaseAuth]);

  useEffect(() => {
    try {
      const { liveSession, ...cohort } = state;
      if (USE_MOCK_API) localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(cohort));
      const owner = accountKey(session);
      if (owner) localStorage.setItem(LIVE_PREFIX + owner, JSON.stringify(liveSession));
    } catch {
      // Ignore quota/private-mode storage errors
    }
  }, [state, session]);

  const selectTask = useCallback((taskId) => {
    if (session?.role !== 'candidate') return;
    setState(prev => (prev.liveSession.taskId === taskId ? prev : {
      ...prev, liveSession: {...buildDefaultState(prev.liveSession.candidateId).liveSession, taskId}
    }));
  }, [session]);
  const clearAssessment = useCallback(() => {
    setState(prev => ({...prev, liveSession:{...buildDefaultState(prev.liveSession.candidateId).liveSession, taskId:prev.liveSession.taskId}}));
  }, []);
  const recordTestSubmission = useCallback((testReport, telemetryLogs, code) => {
    setState((prev) => ({
      ...prev,
      liveSession: {
        ...prev.liveSession,
        testReport,
        taskId: testReport.taskId,
        code,
        vivaResult: null,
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

  const submitVivaDefense = useCallback(async ({ answers, durationUsed, evaluation }) => {
    if (session?.role !== 'candidate') throw new Error('Candidate access required.');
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
      const claims = demoClaims({ candidateId: state.liveSession.candidateId, report, vivaScore, defenseRating, issuedAt: completedAt });
      result = { ...await createSkillProofToken(claims), vivaScore, defenseRating, redactedAnswers };
    }
    const canonicalEvaluation = { ...evaluation, engine: USE_MOCK_API ? 'local-fallback' : result.engine || 'server-rubric',
      codingScore: result.claims.codingScore, defenseScore: result.claims.defenseScore,
      combinedRubricScore: result.claims.rubricScore, defenseRating: result.defenseRating,
      vivaSummary: 'Assessment rubric: 70% coding + 30% defense. ' + (USE_MOCK_API ? 'Simulated local evaluation.' : result.engine === 'gemini' ? 'Gemini rubric evaluation.' : 'Development rubric evaluation (not Gemini).'),
      trustSignals: { ...evaluation?.trustSignals, status: result.claims.evidenceStatus, clearedByDefense: false,
        reviewRecommendation: result.claims.evidenceStatus === 'flagged' ? 'Pending human review' : 'No integrity flag detected' } };
    setState((prev) => {
      if (prev.liveSession.testReport?.submissionId !== report.submissionId) return prev;
      return {
        ...prev,
        liveSession: {
          ...prev.liveSession,
          candidateId: result.claims.sub,
          vivaAnswers: result.redactedAnswers,
          vivaResult: canonicalEvaluation,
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
    return canonicalEvaluation;
  }, [state.liveSession, session]);

  const ensureProofCard = useCallback(async () => {
    const current = state.liveSession;
    if (current.proofToken && current.proofClaims?.submissionId === current.testReport?.submissionId
        && (USE_MOCK_API || !current.proofClaims?.simulated)) {
      return { token: current.proofToken, claims: current.proofClaims };
    }
    return null;
  }, [state.liveSession]);

  const publishLiveCandidate = useCallback(async () => {
    if (session?.role !== 'candidate' || state.scoresLocked) throw new Error('Publishing is not allowed.');
    const { liveSession } = state;
    if (!liveSession.proofToken || !liveSession.testReport?.submissionId || liveSession.proofClaims?.submissionId !== liveSession.testReport.submissionId) {
      throw new Error('Complete the assessment and viva before publishing.');
    }
    if (state.candidates.find(c => c.id === liveSession.candidateId)?.reviewerDecision?.humanReviewed) throw new Error("A human reviewer has already decided this assessment.");
    if (!USE_MOCK_API) {
      await publishLiveCandidateApi({ submissionId: liveSession.testReport.submissionId });
      const remote = await fetchWorkflowState().catch(() => null);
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
      const evidenceStatus = liveSession.proofClaims.evidenceStatus;

      const newCandidate = {
        id: liveSession.candidateId,
        label: 'Candidate (' + liveSession.candidateId + ') · Simulated',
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
            .filter((e) => e.flagged || Number(e.chars) > 40)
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
        identity: demoIdentity(session),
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
  }, [state, session]);

  const updateReviewerDecision = useCallback(async (candidateId, status, note) => {
    if (!canReview(session?.role, state.scoresLocked)) throw new Error('Reviewer access required and scores must be unlocked.');
    const decisionNote = note?.trim() || ({ cleared: 'Human reviewer cleared the integrity flag.', flagged: 'Human reviewer upheld the integrity flag.', verified: 'Human reviewer verified the evidence.' }[status]);
    if (!USE_MOCK_API) {
      await updateReviewerDecisionApi(candidateId, status, decisionNote);
      const remote = await fetchWorkflowState();
      setState((prev) => ({ ...prev, candidates: remote.candidates, auditLog: remote.auditLog }));
      return;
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
            note: decisionNote,
            humanReviewed: true,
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
  }, [session, state.scoresLocked]);

  const setShortlistCutoff = useCallback((cutoff) => {
    if (session?.role !== 'recruiter') return;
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
  }, [session]);

  const lockScores = useCallback(async () => {
    if (session?.role !== 'recruiter') throw new Error('Recruiter access required.');
    if (!USE_MOCK_API) {
      const remote = await lockScoresApi();
      setState(prev => ({ ...prev, ...remote }));
      return;
    }
    setState(prev => prev.scoresLocked ? prev : { ...prev, scoresLocked: true, lockedAt: new Date().toISOString(),
      auditLog: [{ id: 'lock-' + Date.now(), action: 'Blind scores and rankings locked', timestamp: new Date().toISOString() }, ...prev.auditLog] });
  }, [session]);
  const revealIdentities = useCallback(async (reason = 'Final shortlist review') => {
    if (session?.role !== 'recruiter') throw new Error('Recruiter access required.');
    if (!USE_MOCK_API) {
      const remote = await revealIdentitiesApi(reason);
      setState(prev => ({ ...prev, ...remote }));
      return;
    }
    setState(prev => !prev.scoresLocked || prev.identitiesRevealed ? prev : { ...prev, identitiesRevealed: true,
      revealedAt: new Date().toISOString(), auditLog: [{ id: 'reveal-' + Date.now(), action: 'Reveal Gate unlocked (' + reason + ')',
      timestamp: new Date().toISOString() }, ...prev.auditLog] });
  }, [session]);
  const relockIdentities = useCallback(async () => {
    if (session?.role !== 'recruiter') throw new Error('Recruiter access required.');
    if (!USE_MOCK_API) {
      const remote = await relockIdentitiesApi();
      setState(prev => ({ ...prev, ...remote }));
      return;
    }
    setState(prev => relockState(prev));
  }, [session]);

  const resetDemoWorkflow = useCallback(async () => {
    if (!isReviewer(session?.role)) throw new Error('Reviewer access required.');
    if (!USE_MOCK_API) throw new Error('Demo reset is only available in local mock mode.');
    setState(buildDefaultState());
    try {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith(LIVE_PREFIX)) localStorage.removeItem(key);
      }
      localStorage.removeItem(STATE_STORAGE_KEY);
    } catch { /* storage unavailable */ }
  }, [session]);

  const value = useMemo(
    () => ({
      ...state,
      candidates: state.candidates.map(c => ({ ...c, identity: state.identitiesRevealed && session?.role === 'recruiter' ? c.identity : null })),
      workflowError,
      clearAssessment,
      selectTask,
      recordTestSubmission,
      submitVivaDefense,
      ensureProofCard,
      publishLiveCandidate,
      updateReviewerDecision,
      setShortlistCutoff,
      lockScores,
      revealIdentities,
      relockIdentities,
      resetDemoWorkflow,
    }),
    [
      state,
      session,
      workflowError,
      clearAssessment,
      selectTask,
      recordTestSubmission,
      submitVivaDefense,
      ensureProofCard,
      publishLiveCandidate,
      updateReviewerDecision,
      setShortlistCutoff,
      lockScores,
      revealIdentities,
      relockIdentities,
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
