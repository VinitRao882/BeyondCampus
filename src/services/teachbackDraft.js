export function teachbackDraftKey(account, submission) {
  if (!account || !submission) throw new Error('An account and a submission are required');
  return 'bc-teachback-v1:' + JSON.stringify([account, submission]);
}

export function restoreDraft(cached, session) {
  // Never carry an answer into a different round after an interrupted request.
  return sameRound(cached, session) ? cached.answer || '' : '';
}

export function stopPreview(stream) {
  stream?.getTracks().forEach(track => track.stop());
}


export function sameRound(cached, session) {
  return Boolean(cached && session && !session.complete &&
    (cached.roundIndex ?? cached.session?.roundIndex ?? cached.version) === (session.roundIndex ?? session.version));
}

// Decode only to choose a verification endpoint. Never trust these unsigned claims.
export function isTeachbackToken(token) {
  try {
    const part = token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
    return JSON.parse(atob(part)).kind === 'teachback-v1';
  } catch { return false; }
}
