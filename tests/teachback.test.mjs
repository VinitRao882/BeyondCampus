import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreDraft, stopPreview, teachbackDraftKey } from '../src/services/teachbackDraft.js';

test('TeachBack drafts are isolated by account and submission', () => {
  assert.notEqual(teachbackDraftKey('a','s'), teachbackDraftKey('b','s'));
  assert.notEqual(teachbackDraftKey('a','s'), teachbackDraftKey('a','t'));
  assert.notEqual(teachbackDraftKey('a:b','c'), teachbackDraftKey('a','b:c'));
  assert.throws(() => teachbackDraftKey('', 's'));
});
test('offline answer restores only for the same unfinished round', () => {
  const cached = {version:1, answer:'my explanation'};
  assert.equal(restoreDraft(cached,{version:1,complete:false}), 'my explanation');
  assert.equal(restoreDraft(cached,{version:2,complete:false}), '');
  assert.equal(restoreDraft(cached,{version:1,complete:true}), '');
});
test('camera cleanup stops every local media track', () => {
  let stopped=0;
  stopPreview({getTracks:()=>[{stop:()=>stopped++},{stop:()=>stopped++}]});
  stopPreview(null);
  assert.equal(stopped,2);
});
test('prediction revision does not discard the Apply round draft', () => {
  const cached = {version:2,roundIndex:2,answer:'draft'};
  assert.equal(restoreDraft(cached,{version:3,roundIndex:2,complete:false}),'draft');
  assert.equal(restoreDraft(cached,{version:4,roundIndex:3,complete:true}),'');
});
test('unsigned token kind selects verification route, not validity', async () => {
  const {isTeachbackToken}=await import('../src/services/teachbackDraft.js');
  const token='header.'+Buffer.from(JSON.stringify({kind:'teachback-v1'})).toString('base64url')+'.invalid';
  assert.equal(isTeachbackToken(token),true);
  assert.equal(isTeachbackToken('invalid'),false);
});
