import test from 'node:test';
import assert from 'node:assert/strict';
import { canInvite, invitationLabel } from '../src/services/interviewInvitations.js';

test('only eligible locked candidates can receive invitations', () => {
  const candidate = { shortlisted: true, evidenceStatus: 'verified' };
  assert.equal(canInvite(candidate, false), false);
  assert.equal(canInvite(candidate, true), true);
  assert.equal(canInvite({ ...candidate, shortlisted: false }, true), false);
  assert.equal(canInvite({ ...candidate, evidenceStatus: 'flagged' }, true), false);
  for (const status of ['pending', 'accepted', 'declined']) {
    assert.equal(canInvite({ ...candidate, invitation: { status } }, true), false);
  }
  assert.equal(canInvite({ ...candidate, invitation: { status: 'expired' } }, true), true);
});

test('all invitation states have bilingual labels', () => {
  for (const status of ['pending', 'accepted', 'declined', 'expired']) {
    assert.notEqual(invitationLabel(status, 'en'), 'Unknown');
    assert.notEqual(invitationLabel(status, 'hi'), 'अज्ञात');
    assert.notEqual(invitationLabel(status, 'en'), invitationLabel(status, 'hi'));
  }
});
