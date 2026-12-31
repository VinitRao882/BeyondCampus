import test from 'node:test';
import assert from 'node:assert/strict';
import { isCredentialTokenShape, verifySkillProofToken } from '../src/services/proof.js';

test('incomplete and malformed public verification inputs are rejected before network calls', () => {
  for (const token of ['', 'invalid-test-token', 'a.b', 'a..b', 'a.b.c.d', 'a.b.c\nmore', 'a.b.c=', null, 'x'.repeat(12001)+'.b.c']) assert.equal(isCredentialTokenShape(token),false);
  for (const token of ['a.b.c', 'abc_DEF.xyz-012.abc123', ' abc.def.0123456789 ']) assert.equal(isCredentialTokenShape(token),true);
});
test('valid-looking format alone never authenticates a credential', async () => {
  const forged = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJmYWtlIn0.fake';
  assert.equal(isCredentialTokenShape(forged),true);
  assert.equal((await verifySkillProofToken(forged)).valid,false);
});

import { switchAssessmentTask, assessmentForTask, isPublishedAssessment } from '../src/services/workflowRules.js';
test('switching tasks preserves completed assessments for the same account only', () => {
  const original = { candidateId:'BC-X', taskId:'one', testReport:{submissionId:'s1'}, proofToken:'signed', proofClaims:{submissionId:'s1'}, publishedToReview:true };
  const fresh = {candidateId:'BC-X',taskId:'one',testReport:null};
  const changed = switchAssessmentTask({liveSession:original,taskSessions:{}},'two',fresh);
  assert.equal(changed.liveSession.testReport,null);
  assert.equal(assessmentForTask(changed,'one').proofToken,'signed');
  assert.deepEqual(switchAssessmentTask(changed,'one',fresh).liveSession,{...fresh,...original});
  assert.equal(switchAssessmentTask({...changed,taskSessions:{one:{...original,candidateId:'OTHER'}}},'one',fresh).liveSession.proofToken,undefined);
});
test('an older saved proof is not marked submitted when a different proof replaced it', () => {
  const session = {taskId:'one',proofClaims:{submissionId:'s1'},publishedToReview:true};
  assert.equal(isPublishedAssessment(session,{taskId:'one',reviewerDecision:{assessmentSubmissionId:'s2'}}),false);
  assert.equal(isPublishedAssessment({...session,publishedToReview:false},{taskId:'one',reviewerDecision:{assessmentSubmissionId:'s1'}}),true);
  assert.equal(isPublishedAssessment(session,{taskId:'two',reviewerDecision:{}}),false);
});
