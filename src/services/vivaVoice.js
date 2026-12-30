// Native browser speech-to-text: only the transcript is sent to BeyondCampus.
// Do not ask for a second getUserMedia stream; SpeechRecognition requests its
// own permission and unsupported browsers can always use the written defense.
export function speechRecognitionConstructor(browser = globalThis.window) {
  return browser?.SpeechRecognition || browser?.webkitSpeechRecognition || null;
}

export function createVivaVoice({ Recognition, onState, onTranscript, onError, startTimeout = 15000, stopTimeout = 3000 }) {
  let active = null;
  const clearTimer = session => clearTimeout(session.timer);
  function finish(session, error, abort = false) {
    if (active !== session) return;
    active = null;
    clearTimer(session);
    if (abort) {
      try { session.recognition.abort(); } catch { /* already stopped */ }
    }
    onState(null, 'idle');
    if (error) onError(error);
  }

  function start(questionId, language) {
    if (!Recognition) { onError('unsupported'); return; }
    if (active) return; // Never overlap native recognition sessions.
    let recognition;
    try {
      recognition = new Recognition();
      recognition.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
      // One utterance per session works more reliably on mobile; additional
      // utterances append to the same answer when Record is pressed again.
      recognition.continuous = false;
      recognition.interimResults = false;
      const session = { recognition, questionId, phase: 'starting', received: false, finalIndices: new Set() };
      active = session;
      onState(questionId, 'starting');
      recognition.onstart = () => {
        if (active !== session || session.phase !== 'starting') return;
        clearTimer(session);
        session.phase = 'listening';
        onState(questionId, 'listening');
      };
      recognition.onresult = event => {
        if (active !== session) return;
        const parts = [];
        for (let i = event.resultIndex || 0; i < event.results.length; i++) {
          const result = event.results[i];
          if (!result.isFinal || session.finalIndices.has(i)) continue;
          session.finalIndices.add(i);
          const text = result[0]?.transcript?.trim();
          if (text) parts.push(text);
        }
        if (parts.length) {
          session.received = true;
          onTranscript(questionId, parts.join(' '));
        }
      };
      recognition.onerror = event => finish(session, event.error || 'unknown', true);
      recognition.onend = () => finish(session, session.received ? null : 'no-speech');
      session.timer = setTimeout(() => finish(session, 'start-timeout', true), startTimeout);
      recognition.start();
    } catch (error) {
      const code = error?.name === 'NotAllowedError' || error?.name === 'SecurityError' ? 'not-allowed' : 'start-failed';
      if (active) finish(active, code, true);
      else onError(code);
    }
  }

  function stop() {
    const session = active;
    if (!session || session.phase === 'stopping') return;
    clearTimer(session);
    session.phase = 'stopping';
    onState(session.questionId, 'stopping');
    // stop() may still deliver the final transcript before onend. Do not
    // allow a new session or submission until that event has arrived.
    session.timer = setTimeout(() => finish(session, 'stop-timeout', true), stopTimeout);
    try { session.recognition.stop(); } catch { finish(session, 'stop-timeout', true); }
  }

  function dispose() {
    // Cleanup is silent: late callbacks cannot write into another question
    // or into an unmounted page.
    const session = active;
    active = null;
    if (session) {
      clearTimer(session);
      try { session.recognition.abort(); } catch { /* already stopped */ }
    }
  }
  return { start, stop, dispose };
}
