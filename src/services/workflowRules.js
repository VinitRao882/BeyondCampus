export const isReviewer = (role) => role === 'reviewer' || role === 'admin';
export const canReview = (role, locked) => isReviewer(role) && !locked;
export const accountKey = (session) => session?.role === 'candidate'
  ? (session.userId || session.email?.trim().toLowerCase() || session.id) : null;
export const percent = (part, total) => total > 0 ? Math.round(part * 100 / total) : 0;
export function assessmentProgress(session = {}) {
  const workspace = Boolean(session.testReport?.submissionId);
  const viva = workspace && Boolean(session.vivaCompletedAt && session.proofClaims?.submissionId === session.testReport.submissionId);
  return [workspace, workspace, viva, viva && Boolean(session.proofToken)];
}
// Separate UI progress from scoring; submission is a distinct, explicit action.
export function assessmentJourney(session = {}) {
  const steps = assessmentProgress(session);
  return [...steps, Boolean(steps[3] && session.publishedToReview)];
}
export function demoClaims({ candidateId, report, vivaScore, defenseRating, issuedAt }) {
  if (!candidateId || !report?.submissionId) throw new Error('Complete the assessment first.');
  return { sub: candidateId, submissionId: report.submissionId, taskId: report.taskId,
    testsPassed: report.passedCount, testsTotal: report.totalCount,
    codingScore: percent(report.passedCount, report.totalCount),
    defenseScore: percent(vivaScore, 30),
    rubricScore: Math.round((report.totalCount ? report.passedCount / report.totalCount * 70 : 0) + vivaScore),
    defenseRating, evidenceStatus: report.trustSignal, issuedAt, issuer: 'beyondcampus.demo', simulated: true };
}
export function demoIdentity(session) {
  return { realName: session.fullName || 'Demo Candidate', college: session.college || 'Not provided',
    collegeTier: 'Not provided', cgpa: 'Not provided' };
}
export function relockState(state, timestamp = new Date().toISOString()) {
  return { ...state, identitiesRevealed: false, revealedAt: null,
    auditLog: [{ id: 'relock-' + timestamp, action: 'Identities re-locked; scores remain locked', timestamp }, ...state.auditLog].slice(0,20) };
}
export function comparisonStatus(candidate, cutoff) {
  if (candidate.evidenceStatus === 'flagged') return 'flagged';
  if (candidate.evidenceStatus === 'cleared') return 'cleared';
  return candidate.rubricScore < cutoff ? 'failed' : 'verified';
}
export function assessmentSource(candidate, mockMode) {
  return mockMode || ['BC-101','BC-102','BC-103'].includes(candidate.id) ? 'Simulated assessment' : candidate.label?.includes('Dev evaluation') ? 'Development assessment' : candidate.label?.includes('Vercel Sandbox + Gemini') ? 'Vercel Sandbox + Gemini assessment' : candidate.label?.includes('Judge0 + Gemini') ? 'Judge0 + Gemini assessment' : 'Server assessment (source unconfirmed)';
}

// Compare the same three fictional records only; submitted assessments have no measured résumé baseline.
export function demoShortlistChange(candidates = []) {
  const demo = candidates.filter(c => ['BC-101','BC-102','BC-103'].includes(c.id));
  const baseline = demo.filter(c => c.resumeBaseline === 'Shortlisted');
  const blind = demo.filter(c => c.shortlisted);
  const before = new Set(baseline.map(c => c.id));
  const after = new Set(blind.map(c => c.id));
  return { total: demo.length, baseline: baseline.length, blind: blind.length,
    added: blind.filter(c => !before.has(c.id)).map(c=>c.id),
    removed: baseline.filter(c => !after.has(c.id)).map(c=>c.id),
    changed: demo.filter(c => before.has(c.id) !== after.has(c.id)).length };
}

// A closed recruitment round remains immutable. Return the precise reason
// instead of leaving candidates with an unexplained disabled action.
export function publishReviewBlockReason({ scoresLocked = false, humanReviewed = false,
  publishedToReview = false, attachable = false, publishing = false } = {}) {
  if (scoresLocked) return 'scores-locked';
  if (humanReviewed) return 'human-reviewed';
  if (publishedToReview && !attachable) return 'already-published';
  if (publishing) return 'publishing';
  return null;
}

export function publishReviewBlockMessage(reason, lang = 'en') {
  const messages = {
    'scores-locked': {
      en: 'This recruitment round is closed for this assessment. Your scorecard is still available. New review submissions are blocked while scores are locked.',
      hi: 'यह भर्ती चरण बंद है। आपका स्कोरकार्ड उपलब्ध है, लेकिन स्कोर लॉक होने से नए समीक्षा सबमिशन बंद हैं।',
    },
    'human-reviewed': {
      en: 'A human reviewer has already decided your entry in this round. Reviewed evidence cannot be replaced.',
      hi: 'मानव समीक्षक इस भर्ती चरण की आपकी प्रविष्टि पर निर्णय ले चुके हैं। समीक्षा किए गए साक्ष्य को बदला नहीं जा सकता।',
    },
    'already-published': {
      en: 'This assessment is already published to Blind Review.',
      hi: 'यह मूल्यांकन पहले से ब्लाइंड समीक्षा के लिए प्रकाशित है।',
    },
    'publishing': { en: 'Publishing assessment…', hi: 'मूल्यांकन प्रकाशित हो रहा है…' },
  };
  return messages[reason]?.[lang === 'hi' ? 'hi' : 'en'] ?? '';
}

// A failed evaluation must never replace the last completed attempt.
export async function evaluateThenApply(evaluate, apply) {
  const report = await evaluate();
  if (!report?.submissionId) throw new Error('No assessment result was returned.');
  apply(report);
  return report;
}

// A confirmation can authorize exactly one action, never both.
export function nextRevealAction({ scoresLocked, identitiesRevealed, confirmed, role, busy }) {
  if (role !== 'recruiter' || busy || !confirmed || identitiesRevealed) return null;
  return scoresLocked ? 'reveal' : 'lock';
}
export function candidateStageBlock(session, route, lang = 'en') {
  const [ , tested, , proof] = assessmentJourney(session);
  const hi = lang === 'hi';
  if (route === '/candidate/viva' && !tested) return hi ? 'पहले कोडिंग टेस्ट चलाएँ' : 'Run coding tests first';
  if (['/candidate/proof-card','/candidate/teachback','/candidate/proof-card#review-submit'].includes(route) && !proof) return hi ? 'पहले कोड समझाएँ' : 'Complete Live Viva first';
  return '';
}

// Keep completed attempts scoped to the active account and task; never mix credentials.
export function switchAssessmentTask(state, taskId, freshSession) {
  if (!taskId || taskId === state.liveSession.taskId) return state;
  const saved = state.taskSessions?.[taskId];
  const valid = saved?.candidateId === state.liveSession.candidateId && saved?.taskId === taskId;
  return { ...state, taskSessions: { ...state.taskSessions, [state.liveSession.taskId]: state.liveSession },
    liveSession: valid ? { ...freshSession, ...saved } : { ...freshSession, taskId } };
}
export function assessmentForTask(state, taskId) {
  return state.liveSession.taskId === taskId ? state.liveSession : state.taskSessions?.[taskId];
}
// The server stores one active review entry per candidate, not one per task.
export function isPublishedAssessment(session, candidate, mock = false) {
  if (!session?.proofClaims?.submissionId) return false;
  if (candidate?.reviewerDecision?.assessmentSubmissionId) return candidate.reviewerDecision.assessmentSubmissionId === session.proofClaims.submissionId;
  if (candidate) return candidate.taskId === session.taskId && Boolean(session.publishedToReview);
  return mock && Boolean(session.publishedToReview);
}
