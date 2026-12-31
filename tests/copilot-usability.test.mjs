import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateThenApply, nextRevealAction, candidateStageBlock } from '../src/services/workflowRules.js';

test('a rejected or malformed assessment retains the prior result', async () => {
  const old = {submissionId:'old'};
  let current = old;
  const apply = report => { current = report; };
  await assert.rejects(evaluateThenApply(async () => {throw Error('network');}, apply), /network/);
  assert.equal(current, old);
  await assert.rejects(evaluateThenApply(async () => null, apply), /No assessment/);
  assert.equal(current, old);
  await evaluateThenApply(async () => ({submissionId:'new'}), apply);
  assert.equal(current.submissionId, 'new');
});
test('lock and reveal require distinct confirmations and role', () => {
  const state = {role:'recruiter', confirmed:true, scoresLocked:false, identitiesRevealed:false};
  assert.equal(nextRevealAction(state),'lock');
  assert.equal(nextRevealAction({...state,scoresLocked:true,confirmed:false}),null);
  assert.equal(nextRevealAction({...state,scoresLocked:true}),'reveal');
  assert.equal(nextRevealAction({...state,role:'candidate'}),null);
  assert.equal(nextRevealAction({...state,identitiesRevealed:true}),null);
});
test('candidate navigation explains prerequisites without hiding eligible steps', () => {
  assert.match(candidateStageBlock({},'/candidate/viva'), /Run coding/);
  const submitted = {testReport:{submissionId:'s1'}};
  assert.equal(candidateStageBlock(submitted,'/candidate/viva'),'');
  assert.match(candidateStageBlock(submitted,'/candidate/teachback'),/Complete Live Viva/);
  const issued = {...submitted, vivaCompletedAt:'now',proofClaims:{submissionId:'s1'},proofToken:'token'};
  assert.equal(candidateStageBlock(issued,'/candidate/teachback'),'');
  assert.match(candidateStageBlock({...issued,testReport:{submissionId:'s2'}},'/candidate/teachback','hi'), /पहले/);
});
