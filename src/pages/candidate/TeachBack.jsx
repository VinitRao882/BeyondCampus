import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { get, set } from 'idb-keyval';
import { useAuth } from '../../context/AuthContext';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import { useI18n } from '../../hooks/useI18n';
import { TEACHBACK_ENABLED, answerTeachback, getTeachback, startTeachback, verifyTeachback } from '../../services/api';
import { createVivaVoice, speechRecognitionConstructor } from '../../services/vivaVoice';
import { restoreDraft, stopPreview, teachbackDraftKey } from '../../services/teachbackDraft';
import { TeachBackReport } from '../../components/TeachBackEvidence';

export default function TeachBack() {
  const { session } = useAuth();
  const { liveSession } = useBeyondCampus();
  const { lang } = useI18n();
  const id = liveSession?.testReport?.submissionId;
  if (!TEACHBACK_ENABLED || !session?.userId || !id || liveSession?.proofClaims?.submissionId !== id || !liveSession?.proofToken)
    return <div className="mx-auto max-w-3xl p-6"><h1 className="text-2xl font-semibold">TeachBack AI</h1><p className="my-3">{lang === 'hi' ? 'पहले लाइव वाइवा और स्किल प्रूफ कार्ड पूरा करें।' : 'Requires an enabled live assessment and completed Live Viva.'}</p><Link to="/candidate/proof-card" className="lg-pill px-4 py-2">Skill Proof Card</Link></div>;
  return <TeachBackSession key={session.userId + ':' + id} id={id} account={session.userId} offlineOnly={session.offlineOnly} />;
}

function TeachBackSession({ id, account, offlineOnly }) {
  const { lang } = useI18n();
  const tr = (en, hi) => lang === 'hi' ? hi : en;
  const draftKey = teachbackDraftKey(account, id);
  const [state, setState] = useState(null);
  const [answer, setAnswer] = useState('');
  const [ready, setReady] = useState(false);
  const [synced, setSynced] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [storageError, setStorageError] = useState(false);
  const [phase, setPhase] = useState('idle');
  const [online, setOnline] = useState(navigator.onLine);
  const [camera, setCamera] = useState(false);
  const [verification, setVerification] = useState('');
  const voice = useRef(null), stream = useRef(null), video = useRef(null), alive = useRef(false), request = useRef(null), cameraGeneration = useRef(0);
  const writes = useRef(Promise.resolve());
  const draft = useRef(null);
  const persist = (value) => {
    draft.current = value;
    writes.current = writes.current.catch(() => {}).then(() => set(draftKey, value)).catch(() => { if (alive.current) setStorageError(true); });
  };
  function accept(next) {
    const nextAnswer = restoreDraft(draft.current, next);
    setState(next); setAnswer(nextAnswer); setSynced(true);
    persist({ session: next, version: next?.version, answer: nextAnswer });
  }
  async function run(action) {
    if (request.current) return;
    if (!navigator.onLine || offlineOnly) { setError('Offline — reconnect and sign in before submitting.'); return; }
    const ctl = new AbortController();
    request.current = ctl;
    setBusy(true); setError('');
    try {
      const result = await action(ctl.signal);
      if (!ctl.signal.aborted && alive.current) accept(result.session);
    } catch (err) {
      if (!ctl.signal.aborted && alive.current) { setError(err.message || 'TeachBack unavailable'); setSynced(false); }
    } finally {
      if (request.current === ctl) { request.current = null; if (!ctl.signal.aborted && alive.current) setBusy(false); }
    }
  }
  useEffect(() => {
    alive.current = true;
    const ctl = new AbortController();
    const status = () => { setOnline(navigator.onLine); if (!navigator.onLine) setSynced(false); };
    window.addEventListener('online', status); window.addEventListener('offline', status);
    voice.current = createVivaVoice({
      Recognition: speechRecognitionConstructor(),
      onState: (_, p) => setPhase(p),
      onTranscript: (version, text) => {
        const cached = draft.current;
        if (cached?.version !== version) return;
        const value = ((cached.answer || '') + ' ' + text).trim().slice(0, 6000);
        setAnswer(value); persist({ ...cached, answer: value });
      },
      onError: code => setError('Voice input: ' + code + '. Use written input or retry.'),
    });
    (async () => {
      try {
        const cached = await get(draftKey);
        if (ctl.signal.aborted) return;
        draft.current = cached || null;
        if (cached?.session) { setState(cached.session); setAnswer(restoreDraft(cached, cached.session)); }
      } catch { if (!ctl.signal.aborted) setStorageError(true); }
      if (ctl.signal.aborted) return;
      setReady(true);
      if (navigator.onLine && !offlineOnly) await run(signal => getTeachback(id, signal));
    })();
    return () => {
      alive.current = false; ctl.abort(); request.current?.abort(); request.current = null;
      voice.current?.dispose(); cameraGeneration.current++; stopPreview(stream.current); stream.current = null;
      window.speechSynthesis?.cancel();
      window.removeEventListener('online', status); window.removeEventListener('offline', status);
    };
  }, [draftKey, offlineOnly]);
  function edit(value) {
    setAnswer(value);
    persist({ session: state, version: state?.version, answer: value });
  }
  async function toggleCamera() {
    if (camera) { cameraGeneration.current++; stopPreview(stream.current); stream.current = null; setCamera(false); return; }
    const generation = ++cameraGeneration.current;
    try {
      const next = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      if (!alive.current || generation !== cameraGeneration.current) { stopPreview(next); return; }
      stopPreview(stream.current); stream.current = next; setCamera(true);
    } catch { if (alive.current && generation === cameraGeneration.current) setError('Camera unavailable. You can continue without it.'); }
  }
  useEffect(() => { if (camera && video.current) video.current.srcObject = stream.current; }, [camera]);
  useEffect(() => { if (state?.complete) { cameraGeneration.current++; stopPreview(stream.current); stream.current = null; setCamera(false); } }, [state?.complete]);
  const current = state?.rounds?.[state.version];
  const prompt = current?.question?.[lang] || current?.question?.en;
  const canSend = ready && synced && online && !offlineOnly && !busy && phase === 'idle';
  function speak() {
    if (!prompt || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(prompt);
    utterance.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'; window.speechSynthesis.speak(utterance);
  }
  async function verify() {
    setVerification('Checking…');
    try { const result = await verifyTeachback(state.token); if (alive.current) setVerification(result.valid ? 'Server verified linked credential' : 'Invalid credential'); }
    catch { if (alive.current) setVerification('Verification unavailable'); }
  }
  return <div className="mx-auto max-w-[1040px] px-4 py-6 space-y-4">
    <div><Link className="text-sm underline" to="/candidate/proof-card">{tr('Back to Skill Proof Card', 'स्किल प्रूफ कार्ड पर वापस')}</Link>
      <h1 className="text-2xl font-semibold mt-3">TeachBack AI</h1>
      <p className="text-sm opacity-75 mt-1">{tr('Teach an AI learner, correct its misconception, then apply your knowledge. Optional; your original 70:30 score stays unchanged.', 'AI विद्यार्थी को सिखाएँ, गलत धारणा सुधारें और ज्ञान लागू करें। वैकल्पिक; मूल 70:30 स्कोर नहीं बदलता।')}</p></div>
    <div className="flex gap-2 flex-wrap text-xs">
      {['Teach', 'Correct', 'Apply'].map((name, i) => <span key={name} className={'lg-pill px-4 py-2 ' + (state?.version === i ? 'font-bold border-[#eb5e28]' : '')}>{i+1}. {tr(name, ['सिखाएँ','सुधारें','लागू करें'][i])}{state?.version > i ? ' ✓' : ''}</span>)}
    </div>
    {!online || offlineOnly || !synced ? <p className="lg-well rounded-lg p-3 text-sm">{tr('Draft mode — reconnect and reload session before submitting.', 'ड्राफ्ट मोड — भेजने से पहले कनेक्ट करके सत्र लोड करें।')} <button type="button" className="underline" disabled={!ready || busy || !online || offlineOnly || phase !== 'idle'} onClick={() => run(s => getTeachback(id,s))}>{tr('Reload session', 'सत्र लोड करें')}</button></p> : null}
    {storageError && <p role="alert">Local draft storage unavailable. Keep this page open or copy your answer.</p>}
    {error && <p role="alert" className="lg-well rounded-lg p-3 text-sm">{error}</p>}
    {!state && <button type="button" disabled={!canSend} className="lg-pill-primary px-5 py-2 disabled:opacity-50" onClick={() => run(s => startTeachback(id,s))}>{busy ? 'Loading…' : tr('Start TeachBack', 'TeachBack शुरू करें')}</button>}
    {current && !state.complete && <section className="lg-card rounded-2xl p-5 space-y-4">
      <div className="flex justify-between gap-2"><strong>AI learner · {current.name}</strong><button type="button" onClick={speak} disabled={!window.speechSynthesis || phase !== 'idle'} className="lg-pill px-3 py-1 text-xs">{tr('Listen', 'सुनें')}</button></div>
      <p className="text-base leading-relaxed">{prompt}</p>
      <label className="block text-sm">{tr('Your explanation', 'आपका स्पष्टीकरण')}<textarea className="lg-input mt-2 w-full rounded-xl p-3" rows={7} maxLength={6000} value={answer} disabled={busy || phase !== 'idle'} onChange={e => edit(e.target.value)} /></label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="lg-pill px-4 py-2 text-sm" disabled={busy || !speechRecognitionConstructor() || !online} onClick={() => { window.speechSynthesis?.cancel(); if (phase === 'idle') voice.current.start(state.version, lang); else voice.current.stop(); }}>{phase === 'idle' ? tr('Voice input', 'वॉइस इनपुट') : tr('Stop voice', 'आवाज़ रोकें')}</button>
        <button type="button" className="lg-pill-primary px-4 py-2 text-sm disabled:opacity-50" disabled={!canSend || !answer.trim()} onClick={() => { window.speechSynthesis?.cancel(); run(s => answerTeachback(id,state.version,answer,s)); }}>{busy ? tr('Evaluating…','मूल्यांकन…') : tr('Submit round','राउंड भेजें')}</button>
      </div><p className="text-xs opacity-75">{tr('Text is saved on this device; only submitted text goes to the backend. Browser speech recognition may use its own online service.', 'टेक्स्ट डिवाइस पर सहेजा जाता है। ब्राउज़र आवाज़ पहचान के लिए अपनी ऑनलाइन सेवा उपयोग कर सकता है।')}</p>
    </section>}
    {!state?.complete && <section className="lg-card rounded-xl p-4"><button type="button" className="lg-pill px-3 py-2 text-sm" onClick={toggleCamera}>{camera ? tr('Stop camera','कैमरा बंद करें') : tr('Optional camera preview','वैकल्पिक कैमरा प्रीव्यू')}</button><p className="text-xs mt-2">{tr('Local preview only; no recording, upload or face scoring. Camera is not required.', 'केवल स्थानीय प्रीव्यू; रिकॉर्डिंग, अपलोड या चेहरे का स्कोर नहीं। कैमरा आवश्यक नहीं।')}</p>{camera && <video ref={video} autoPlay muted playsInline className="mt-3 w-full max-w-xs rounded-lg" />}</section>}
    {state?.complete && <><TeachBackReport evidence={state} detailed /><section className="lg-card rounded-xl p-4 space-y-3"><h2 className="font-semibold">{tr('Linked TeachBack credential','लिंक किया TeachBack प्रमाणपत्र')}</h2><p className="text-xs">{tr('Publish your Skill Proof Card to share this additional evidence anonymously, if scores are still unlocked and not reviewed.','स्कोर लॉक या समीक्षा से पहले पूरक साक्ष्य साझा करने के लिए स्किल प्रूफ कार्ड प्रकाशित करें।')}</p><textarea readOnly className="lg-input w-full p-2 text-xs" rows={3} value={state.token}/><div className="flex flex-wrap gap-2"><button className="lg-pill px-3 py-2 text-xs" onClick={() => navigator.clipboard.writeText(state.token).catch(() => setError('Copy manually'))}>{tr('Copy token','टोकन कॉपी करें')}</button><button className="lg-pill-primary px-3 py-2 text-xs" onClick={verify}>{tr('Verify link','लिंक सत्यापित करें')}</button><Link className="lg-pill px-3 py-2 text-xs" to="/candidate/proof-card">{tr('Publish via Proof Card','प्रूफ कार्ड से प्रकाशित करें')}</Link></div><p role="status" className="text-xs">{verification}</p></section></>}
  </div>;
}
