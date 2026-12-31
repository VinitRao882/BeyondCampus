import test from 'node:test';
import assert from 'node:assert/strict';
import { accountKey, canReview, demoClaims, demoIdentity, relockState, comparisonStatus, assessmentProgress, assessmentSource } from '../src/services/workflowRules.js';
import { evaluateVivaAnswers } from '../src/services/api.js';

const report = { submissionId: 'SUB-1', taskId: 'task-fastapi-001', passedCount: 4, totalCount: 5, trustSignal: 'flagged' };
test('demo credential uses active candidate, canonical 70/30 scores, and retains flags', () => {
  const claims = demoClaims({ candidateId: 'BC-704', report, vivaScore: 24, defenseRating: 'Strong defense', issuedAt: '2026-12-28' });
  assert.equal(claims.sub, 'BC-704');
  assert.equal(claims.codingScore, 80);
  assert.equal(claims.defenseScore, 80);
  assert.equal(claims.rubricScore, 80);
  assert.equal(claims.evidenceStatus, 'flagged');
  assert.equal(claims.simulated, true);
  assert.throws(() => demoClaims({ candidateId: 'BC-704', report: null }), /assessment/);
});
test('demo identity is registered profile, does not invent CGPA, accounts scoped independently', () => {
  const a = { role: 'candidate', email: 'a@example.com', id: 'BC-704', fullName: 'Demo A', college: 'Demo College' };
  assert.equal(demoIdentity(a).realName, 'Demo A');
  assert.equal(demoIdentity(a).cgpa, 'Not provided');
  assert.notEqual(accountKey(a), accountKey({ ...a, email: 'b@example.com' }));
  assert.equal(accountKey({ role: 'recruiter', id: 'REC-01' }), null);
});
test('only reviewer can change unlocked decisions', () => {
  assert.equal(canReview('recruiter', false), false);
  assert.equal(canReview('candidate', false), false);
  assert.equal(canReview('reviewer', false), true);
  assert.equal(canReview('reviewer', true), false);
});
test('relock preserves cohort, cutoff and score lock', () => {
  const initial = { scoresLocked: true, identitiesRevealed: true, revealedAt: 'now', candidates: [{ id: 'BC-704', rubricScore: 80 }], shortlistCutoff: 75, auditLog: [] };
  const next = relockState(initial);
  assert.equal(next.identitiesRevealed, false);
  assert.equal(next.scoresLocked, true);
  assert.deepEqual(next.candidates, initial.candidates);
  assert.equal(next.shortlistCutoff, 75);
  assert.equal(next.auditLog.length, 1);
});
test('comparison labels high score flagged, and marks mock and baseline simulated', () => {
  assert.equal(comparisonStatus({ rubricScore: 100, evidenceStatus: 'flagged' }, 75), 'flagged');
  assert.equal(comparisonStatus({ rubricScore: 44, evidenceStatus: 'verified' }, 75), 'failed');
  assert.equal(assessmentSource({ id: 'BC-704' }, true), 'Simulated assessment');
  assert.equal(assessmentSource({ id: 'BC-101' }, false), 'Simulated assessment');
});
test('progress requires actual submission and matching proof', () => {
  assert.deepEqual(assessmentProgress({}), [false,false,false,false]);
  assert.deepEqual(assessmentProgress({testReport: report}), [true,true,false,false]);
  assert.deepEqual(assessmentProgress({testReport: report, vivaCompletedAt: 'now', proofClaims: {submissionId: 'other'}, proofToken: 'x'}), [true,true,false,false]);
  assert.deepEqual(assessmentProgress({testReport: report, vivaCompletedAt: 'now', proofClaims: {submissionId: 'SUB-1'}, proofToken: 'x'}), [true,true,true,true]);
});
test('strong fallback defense does not automatically clear paste risk', async () => {
  const result = await evaluateVivaAnswers({testReport: {...report, codingScore: 80, results: []},
    telemetryLogs: { flaggedPastes: 1, pasteEvents: [{ chars: 948, flagged: true }], totalEdits: 1 },
    questions: [{ id: 'vq-1' }], answers: {'vq-1':'KeyError HTTPException 404 500 paid refunded zero empty round if else filter status 0.0'}});
  assert.equal(result.trustSignals.status, 'flagged');
  assert.equal(result.trustSignals.clearedByDefense, false);
});

test('development and remote assessment sources are distinguished', () => {
  assert.equal(assessmentSource({id:'BC-104',label:'Candidate D · Dev evaluation'}, false), 'Development assessment');
  assert.equal(assessmentSource({id:'BC-104',label:'Candidate D · Judge0 + Gemini'}, false), 'Judge0 + Gemini assessment');
});

test('shortlist change uses only the three synthetic demo profiles', async () => {
  const { demoShortlistChange } = await import('../src/services/workflowRules.js');
  const result = demoShortlistChange([
    {id:'BC-101',resumeBaseline:'Not shortlisted',shortlisted:true},
    {id:'BC-102',resumeBaseline:'Shortlisted',shortlisted:false},
    {id:'BC-103',resumeBaseline:'Not shortlisted',shortlisted:false},
    {id:'BC-OTHER',resumeBaseline:'Not shortlisted',shortlisted:true},
  ]);
  assert.deepEqual(result, {total:3,baseline:1,blind:1,added:['BC-101'],removed:['BC-102'],changed:2});
});

test('computeSkillMatches scores candidate skills against task stack and metadata', async () => {
  const { computeSkillMatches } = await import('../src/services/skillMatch.js');
  const task = {
    role: { en: 'Python Backend Developer' },
    title: { en: 'Debug FastAPI Invoice API' },
    stack: ['Python 3.11', 'FastAPI', 'REST APIs'],
    summary: { en: 'Fix HTTP 404 and invoice calculations.' },
  };
  const match = computeSkillMatches(['Python', 'FastAPI', 'React'], task);
  assert.deepEqual(match.matchedSkills, ['Python', 'FastAPI']);
  assert.equal(match.score, 2);
});
