// Display helpers only; the server makes every authorization decision.
const LABELS = {
  pending: ['Awaiting response', 'उत्तर की प्रतीक्षा'],
  accepted: ['Accepted', 'स्वीकृत'],
  declined: ['Declined', 'अस्वीकृत'],
  expired: ['Expired', 'समाप्त'],
};
export function invitationLabel(status, lang) {
  return (LABELS[status] || ['Unknown', 'अज्ञात'])[lang === 'hi' ? 1 : 0];
}
export function canInvite(candidate, scoresLocked) {
  return Boolean(scoresLocked && candidate.shortlisted && candidate.evidenceStatus !== 'flagged'
    && (!candidate.invitation || candidate.invitation.status === 'expired'));
}
