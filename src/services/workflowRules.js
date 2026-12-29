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
  return mockMode || ['BC-101','BC-102','BC-103'].includes(candidate.id) ? 'Simulated assessment' : candidate.label?.includes('Dev evaluation') ? 'Development assessment' : candidate.label?.includes('Judge0 + Gemini') ? 'Judge0 + Gemini assessment' : 'Server assessment (source unconfirmed)';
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
