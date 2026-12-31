import test from 'node:test';
import assert from 'node:assert/strict';
import { assessmentJourney, assessmentProgress } from '../src/services/workflowRules.js';

const tested = { testReport: { submissionId: 'sub-1' } };
const explained = { ...tested, vivaCompletedAt: '2026-12-31', proofClaims: {submissionId: 'sub-1'}, proofToken: 'test-token' };

test('fifth step is incomplete until explicit review submission', () => {
  assert.deepEqual(assessmentJourney({}), [false, false, false, false, false]);
  assert.deepEqual(assessmentJourney(tested), [true, true, false, false, false]);
  assert.deepEqual(assessmentJourney(explained), [true, true, true, true, false]);
  assert.deepEqual(assessmentJourney({...explained, publishedToReview: true}), [true, true, true, true, true]);
});
test('stale proof and published flag cannot mark a different submission complete', () => {
  assert.deepEqual(assessmentJourney({...explained, testReport: {submissionId: 'sub-2'}, publishedToReview: true}), [true,true,false,false,false]);
});
test('a published flag alone cannot create progress; existing four-stage API is unchanged', () => {
  assert.deepEqual(assessmentJourney({publishedToReview:true}), [false,false,false,false,false]);
  assert.deepEqual(assessmentProgress(explained), [true,true,true,true]);
});
