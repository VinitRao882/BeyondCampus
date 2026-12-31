import test from 'node:test';
import assert from 'node:assert/strict';
import { publishReviewBlockReason, publishReviewBlockMessage } from '../src/services/workflowRules.js';

test('completed flagged TeachBack assessment can publish to an open round', () => {
  assert.equal(publishReviewBlockReason({ scoresLocked: false, attachable: true, evidenceStatus: 'flagged' }), null);
});

test('locked round blocks publication even when TeachBack is complete', () => {
  const reason = publishReviewBlockReason({ scoresLocked: true, attachable: true });
  assert.equal(reason, 'scores-locked');
  assert.match(publishReviewBlockMessage(reason), /recruitment round is closed/);
  assert.match(publishReviewBlockMessage(reason), /scorecard is still available/);
  assert.match(publishReviewBlockMessage(reason, 'hi'), /भर्ती चरण बंद/);
});

test('human review cannot be overwritten by new TeachBack evidence', () => {
  assert.equal(publishReviewBlockReason({ humanReviewed: true, attachable: true }), 'human-reviewed');
});

test('allow attaching supplementary evidence only before lock and review', () => {
  assert.equal(publishReviewBlockReason({ publishedToReview: true, attachable: true }), null);
  assert.equal(publishReviewBlockReason({ publishedToReview: true, attachable: false }), 'already-published');
  assert.equal(publishReviewBlockReason({ scoresLocked: true, publishedToReview: true, attachable: true }), 'scores-locked');
});

test('in-flight publication is disabled and available publication has no blocker', () => {
  assert.equal(publishReviewBlockReason({ publishing: true }), 'publishing');
  assert.equal(publishReviewBlockMessage(publishReviewBlockReason({})), '');
});
