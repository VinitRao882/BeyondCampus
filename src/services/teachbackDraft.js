export function teachbackDraftKey(account, submission) {
  if (!account || !submission) throw new Error('An account and a submission are required');
  return 'bc-teachback-v1:' + JSON.stringify([account, submission]);
}

export function restoreDraft(cached, session) {
  // Never carry an answer into a different round after an interrupted request.
  return cached?.version === session?.version && !session?.complete ? cached.answer || '' : '';
}

export function stopPreview(stream) {
  stream?.getTracks().forEach(track => track.stop());
}
