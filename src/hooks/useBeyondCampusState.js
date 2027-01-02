import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useRef,
} from 'react';
import { CANDIDATES, SHORTLIST_CUTOFF } from '../services/mockData';
import {
  USE_MOCK_API,
  computeRubricScore,
  fetchWorkflowState,
  fetchReviewRounds,
  lockScoresApi,
  sendInterviewInvitation,
  publishLiveCandidateApi,
  revealIdentitiesApi,
  relockIdentitiesApi,
  submitVivaApi,
  updateCutoffApi,
  updateReviewerDecisionApi,
} from '../services/api';
import { createSkillProofToken, redactPII } from '../services/proof';
import { accountKey, canReview, isReviewer, demoClaims, demoIdentity, relockState, switchAssessmentTask, isPublishedAssessment } from '../services/workflowRules';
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
    canManageScores: USE_MOCK_API,
    lockedAt: null,
    identitiesRevealed: false,
    revealedAt: null,
    auditLog: [],
    taskSessions: {},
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
    const active = saved?.liveSession || saved;
    const ownerMatches = active?.candidateId === fresh.liveSession.candidateId;
    const taskSessions = ownerMatches ? Object.fromEntries(Object.entries(saved?.taskSessions || {}).filter(([id, item]) => item?.taskId === id && item?.candidateId === fresh.liveSession.candidateId)) : {};
    return { ...fresh, ...(cohort || {}), taskSessions, liveSession: ownerMatches
      ? { ...fresh.liveSession, ...active } : fresh.liveSession };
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
  const [reviewRounds, setReviewRounds] = useState([]);
  const [staffRound, setStaffRound] = useState('task-fastapi-001');
  const roundId = session?.role === 'candidate' ? state.liveSession.taskId : staffRound;
  const currentRound = useRef(roundId);
  currentRound.current = roundId;
  const [loadedRound, setLoadedRound] = useState(null);
  const [refreshCount, setRefreshCount] = useState(0);
  const retryWorkflow = useCallback(() => setRefreshCount(n => n+1), []);
  const refreshReviewRounds = useCallback(async () => {
    if (USE_MOCK_API || !['reviewer','recruiter'].includes(session?.role)) return;
    try {
      const items = await fetchReviewRounds();
      setReviewRounds(items);
      setStaffRound(old => old === 'legacy' || items.some(item => item.id === old) ? old : items[0]?.id || 'legacy');
    } catch (error) { setWorkflowError(error.message || 'Unable to load assessments'); }
  }, [session]);
  useEffect(() => { refreshReviewRounds(); }, [refreshReviewRounds]);
  const roundReady = USE_MOCK_API || loadedRound === roundId;
  const historical = !USE_MOCK_API && roundId === 'legacy';


  useEffect(() => {
    // Load backend state for both Supabase JWT sessions and local FastAPI SQLite demo sessions.
    if (USE_MOCK_API || !session || (isSupabaseAuth && !session?.accessToken)) return undefined;
    let active = true;
    setLoadedRound(null);
    fetchWorkflowState(roundId)
      .then((remote) => {
        if (!active || !remote) return;
        setWorkflowError('');
        setLoadedRound(roundId);
        setState((prev) => ({
          ...prev,
          candidates: remote.candidates || prev.candidates,
          shortlistCutoff: remote.shortlistCutoff ?? prev.shortlistCutoff,
          scoresLocked: Boolean(remote.scoresLocked),
          canManageScores: Boolean(remote.canManageScores),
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
  }, [session, isSupabaseAuth, roundId, refreshCount]);

  useEffect(() => {
    try {
      const { liveSession, taskSessions, ...cohort } = state;
      if (USE_MOCK_API) localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(cohort));
      const owner = accountKey(session);
      if (owner) localStorage.setItem(LIVE_PREFIX + owner, JSON.stringify({liveSession, taskSessions}));
    } catch {
      // Ignore quota/private-mode storage errors
    }
  }, [state, session]);

  const selectTask = useCallback((taskId) => {
    if (session?.role !== 'candidate') return;
    setState(prev => switchAssessmentTask(prev, taskId, buildDefaultState(prev.liveSession.candidateId).liveSession));
  }, [session]);
  const clearAssessment = useCallback(() => {
    setState(prev => {
      const { [prev.liveSession.taskId]: discarded, ...taskSessions } = prev.taskSessions;
      return { ...prev, taskSessions, liveSession: {...buildDefaultState(prev.liveSession.candidateId).liveSession, taskId:prev.liveSession.taskId} };
    });
  }, []);
  const recordTestSubmission = useCallback((testReport, telemetryLogs, code) => {
    setState((prev) => {
      const current = prev.liveSession.taskId === testReport.taskId;
      const previous = current ? prev.liveSession : prev.taskSessions[testReport.taskId] || buildDefaultState(prev.liveSession.candidateId).liveSession;
      const next = {
        ...previous,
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
      };
      return current ? {...prev, liveSession:next} : {...prev, taskSessions:{...prev.taskSessions,[testReport.taskId]:next}};
    });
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
      vivaSummary: 'Assessment rubric: 70% coding + 30% defense. ' + (USE_MOCK_API ? 'Preview rubric evaluation.' : result.engine === 'gemini' ? 'AI rubric evaluation.' : 'Standard rubric evaluation.'),
      trustSignals: { ...evaluation?.trustSignals, status: result.claims.evidenceStatus, clearedByDefense: false,
        reviewRecommendation: result.claims.evidenceStatus === 'flagged' ? 'Pending human review' : 'No integrity flag detected' } };
    setState((prev) => {
      const current = prev.liveSession.testReport?.submissionId === report.submissionId;
      const previous = current ? prev.liveSession : prev.taskSessions[report.taskId];
      if (previous?.testReport?.submissionId !== report.submissionId) return prev;
      const next = {
          ...previous,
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
      };
      return current ? {...prev,liveSession:next} : {...prev,taskSessions:{...prev.taskSessions,[report.taskId]:next}};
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
    if (session?.role !== 'candidate' || !roundReady || state.scoresLocked) throw new Error('Publishing is not allowed.');
    const { liveSession } = state;
    if (!liveSession.proofToken || !liveSession.testReport?.submissionId || liveSession.proofClaims?.submissionId !== liveSession.testReport.submissionId) {
      throw new Error('Complete the assessment and viva before publishing.');
    }
    if (state.candidates.find(c => c.id === liveSession.candidateId)?.reviewerDecision?.humanReviewed) throw new Error("A human reviewer has already decided this assessment.");
    if (!USE_MOCK_API) {
      const published = await publishLiveCandidateApi({ submissionId: liveSession.testReport.submissionId }, roundId);
      const remote = await fetchWorkflowState(roundId).catch(() => null);
      if (currentRound.current !== roundId) return;
      setState((prev) => ({
        ...prev,
        candidates: remote?.candidates || [...prev.candidates.filter(c => c.id !== published.id), published],
        scoresLocked: remote?.scoresLocked ?? prev.scoresLocked,
        auditLog: remote?.auditLog || prev.auditLog,
        liveSession: prev.liveSession.testReport?.submissionId === liveSession.testReport.submissionId ? { ...prev.liveSession, publishedToReview: true } : prev.liveSession,
        taskSessions: prev.taskSessions[liveSession.taskId]?.testReport?.submissionId === liveSession.testReport.submissionId ? {...prev.taskSessions,[liveSession.taskId]:{...prev.taskSessions[liveSession.taskId],publishedToReview:true}} : prev.taskSessions,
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
        label: 'Candidate (' + liveSession.candidateId + ')',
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
          assessmentSubmissionId: liveSession.testReport.submissionId,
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
  }, [state, session, roundReady, roundId]);

  const updateReviewerDecision = useCallback(async (candidateId, status, note) => {
    if (!roundReady || historical || !canReview(session?.role, state.scoresLocked)) throw new Error('Reviewer access required and scores must be unlocked.');
    const decisionNote = note?.trim() || ({ cleared: 'Human reviewer cleared the integrity flag.', flagged: 'Human reviewer upheld the integrity flag.', verified: 'Human reviewer verified the evidence.' }[status]);
    if (!USE_MOCK_API) {
      await updateReviewerDecisionApi(candidateId, status, decisionNote, roundId);
      const remote = await fetchWorkflowState(roundId);
      if (currentRound.current !== roundId) return;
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
            ...c.reviewerDecision,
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
  }, [session, state.scoresLocked, roundReady, historical, roundId]);

  const setShortlistCutoff = useCallback(async (cutoff) => {
    if (USE_MOCK_API ? session?.role !== 'recruiter' : !state.canManageScores) throw new Error('Score management access required.');
    if (!roundReady || historical || state.scoresLocked) throw new Error('Scores are locked or assessment is loading.');
    if (!Number.isInteger(cutoff) || cutoff < 40 || cutoff > 95) throw new Error('Cutoff must be an integer between 40 and 95.');
    if (!USE_MOCK_API) {
      const remote = await updateCutoffApi(cutoff, roundId);
      if (currentRound.current !== roundId) return;
      setState(prev => prev.scoresLocked ? prev : ({
        ...prev, shortlistCutoff: remote.shortlistCutoff, candidates: remote.candidates
      }));
      return;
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
  }, [session, state.canManageScores, state.scoresLocked, roundReady, historical, roundId]);

  const lockScores = useCallback(async () => {
    if (USE_MOCK_API ? session?.role !== 'recruiter' : !state.canManageScores) throw new Error('Score management access required.');
    if (!USE_MOCK_API) {
      if (!roundReady || historical) throw new Error("Assessment is loading or historical.");
      const remote = await lockScoresApi(roundId);
      if (currentRound.current !== roundId) return;
      setState(prev => ({ ...prev, ...remote }));
      return;
    }
    setState(prev => prev.scoresLocked ? prev : { ...prev, scoresLocked: true, lockedAt: new Date().toISOString(),
      auditLog: [{ id: 'lock-' + Date.now(), action: 'Blind scores and rankings locked', timestamp: new Date().toISOString() }, ...prev.auditLog] });
  }, [session, state.canManageScores, roundReady, historical, roundId]);
  const inviteCandidate = useCallback(async (candidateId) => {
    if (USE_MOCK_API || session?.role !== 'recruiter' || !roundReady || historical || !state.scoresLocked)
      throw new Error('A locked live assessment is required.');
    const remote = await sendInterviewInvitation(candidateId, roundId);
    if (currentRound.current === roundId) setState(prev => ({ ...prev, ...remote }));
  }, [session, roundReady, historical, roundId, state.scoresLocked]);

  const revealIdentities = useCallback(async (reason = 'Final shortlist review') => {
    if (session?.role !== 'recruiter') throw new Error('Recruiter access required.');
    if (!USE_MOCK_API) {
      if (!roundReady || historical) throw new Error("Assessment is loading or historical.");
      const remote = await revealIdentitiesApi(reason, roundId);
      if (currentRound.current !== roundId) return;
      setState(prev => ({ ...prev, ...remote }));
      return;
    }
    setState(prev => !prev.scoresLocked || prev.identitiesRevealed ? prev : { ...prev, identitiesRevealed: true,
      revealedAt: new Date().toISOString(), auditLog: [{ id: 'reveal-' + Date.now(), action: 'Reveal Gate unlocked (' + reason + ')',
      timestamp: new Date().toISOString() }, ...prev.auditLog] });
  }, [session, roundReady, historical, roundId]);
  const relockIdentities = useCallback(async () => {
    if (session?.role !== 'recruiter') throw new Error('Recruiter access required.');
    if (!USE_MOCK_API) {
      if (!roundReady || historical) throw new Error("Assessment is loading or historical.");
      const remote = await relockIdentitiesApi(roundId);
      if (currentRound.current !== roundId) return;
      setState(prev => ({ ...prev, ...remote }));
      return;
    }
    setState(prev => relockState(prev));
  }, [session, roundReady, historical, roundId]);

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
      roundId, reviewRounds, setStaffRound, refreshReviewRounds, retryWorkflow, roundReady, historical,
      auditLog: roundReady ? state.auditLog : [],
      canManageScores: roundReady && !historical && (USE_MOCK_API ? session?.role === 'recruiter' : state.canManageScores),
      scoresLocked: !roundReady || historical || state.scoresLocked,
      identitiesRevealed: roundReady && state.identitiesRevealed,
      liveSession: {
        ...state.liveSession,
        publishedToReview: roundReady
          ? isPublishedAssessment(state.liveSession, state.candidates.find(c => c.id === state.liveSession.candidateId), USE_MOCK_API)
          : Boolean(state.liveSession.publishedToReview),
      },
      candidates: (roundReady ? state.candidates : []).map(c => ({ ...c, identity: state.identitiesRevealed && session?.role === 'recruiter' ? c.identity : null })),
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
      inviteCandidate,
      revealIdentities,
      relockIdentities,
      resetDemoWorkflow,
    }),
    [
      state,
      session,
      workflowError,
      roundId, reviewRounds, refreshReviewRounds, retryWorkflow, roundReady, historical,
      clearAssessment,
      selectTask,
      recordTestSubmission,
      submitVivaDefense,
      ensureProofCard,
      publishLiveCandidate,
      updateReviewerDecision,
      setShortlistCutoff,
      lockScores,
      inviteCandidate,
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
