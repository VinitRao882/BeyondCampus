import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { get, set } from 'idb-keyval';
import { useAuth } from '../../context/AuthContext';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import { useI18n } from '../../hooks/useI18n';
import { TEACHBACK_ENABLED, answerTeachback, getTeachback, startTeachback, verifyTeachback, predictTeachback } from '../../services/api';
import { createVivaVoice, speechRecognitionConstructor } from '../../services/vivaVoice';
import { restoreDraft, sameRound, stopPreview, teachbackDraftKey } from '../../services/teachbackDraft';
import { TeachBackReport } from '../../components/TeachBackEvidence';
import LessonThread from '../../components/teachback/LessonThread';
import CodeBoard from '../../components/teachback/CodeBoard';
import AnswerDock from '../../components/teachback/AnswerDock';
import StepRail from '../../components/StepRail';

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
  const [prediction, setPrediction] = useState('');
  const [focusLine, setFocusLine] = useState(null);
  const [pasteCount, setPasteCount] = useState(0);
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
    const same = sameRound(draft.current, next);
    const nextAnswer = restoreDraft(draft.current, next);
    const extra = same ? {prediction: draft.current.prediction || '', focusLine: draft.current.focusLine ?? null, pasteCount: draft.current.pasteCount || 0} : {prediction:'', focusLine:null, pasteCount:0};
    setState(next); setAnswer(nextAnswer); setSynced(true);
    setPrediction(extra.prediction); setFocusLine(extra.focusLine); setPasteCount(extra.pasteCount);
    persist({ session: next, version: next?.version, roundIndex: next?.roundIndex, answer: nextAnswer, ...extra });
  }
  async function run(action) {
    if (request.current) return;
    if (!navigator.onLine || offlineOnly) { setError(tr('Offline — reconnect and sign in before submitting.','ऑफ़लाइन — भेजने से पहले कनेक्ट और साइन इन करें।')); return; }
    const ctl = new AbortController();
    request.current = ctl;
    setBusy(true); setError('');
    try {
      const result = await action(ctl.signal);
      if (!ctl.signal.aborted && alive.current) accept(result.session);
    } catch (err) {
      if (!ctl.signal.aborted && alive.current) {
        setError(lang === 'hi' ? 'TeachBack अनुरोध विफल। दोबारा कोशिश करें।' : (err.message || 'TeachBack unavailable'));
        // A retry is safe: the server compares revisions. Reconcile immediately on conflict.
        if (err.status === 409) {
          try { const latest = await getTeachback(id, ctl.signal); if (!ctl.signal.aborted && alive.current) accept(latest.session); }
          catch { if (!ctl.signal.aborted && alive.current) setSynced(false); }
        }
      }
    } finally {
      if (request.current === ctl) { request.current = null; if (!ctl.signal.aborted && alive.current) setBusy(false); }
    }
  }
  useEffect(() => {
    alive.current = true; setBusy(false); setSynced(false);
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
        if (cached?.session) { setState(cached.session); setAnswer(restoreDraft(cached, cached.session)); setPrediction(cached.prediction || ""); setFocusLine(cached.focusLine ?? null); setPasteCount(cached.pasteCount || 0); }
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
    persist({ ...draft.current, session: state, version: state?.version, roundIndex: state?.roundIndex, answer: value });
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
  const roundIndex = state?.roundIndex ?? state?.version;
  const current = state?.complete ? null : state?.rounds?.[roundIndex];
  const predictionPending = Boolean(current?.predictionCase && !current.prediction);
  const prompt = current?.question?.[lang] || current?.question?.en;
  const canSend = ready && synced && online && !offlineOnly && !busy && phase === 'idle';
  function editPrediction(value) { setPrediction(value); persist({...draft.current, prediction:value}); }
  function selectLine(value) { setFocusLine(value); persist({...draft.current, focusLine:value}); }
  function onPaste() { const count=(draft.current?.pasteCount || 0)+1; setPasteCount(count); persist({...draft.current,pasteCount:count}); }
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
    <StepRail current="proof" />
    <div className="flex gap-2 flex-wrap text-xs">
      {['Teach', 'Correct', 'Apply'].map((name, i) => <span key={name} className={'lg-pill px-4 py-2 ' + (roundIndex === i ? 'font-bold border-[#eb5e28]' : '')}>{i+1}. {tr(name, ['सिखाएँ','सुधारें','लागू करें'][i])}{roundIndex > i ? ' ✓' : ''}</span>)}
    </div>
    {!online || offlineOnly || !synced ? <p className="lg-well rounded-lg p-3 text-sm">{tr('Draft mode — reconnect and reload session before submitting.', 'ड्राफ्ट मोड — भेजने से पहले कनेक्ट करके सत्र लोड करें।')} <button type="button" className="underline" disabled={!ready || busy || !online || offlineOnly || phase !== 'idle'} onClick={() => run(s => getTeachback(id,s))}>{tr('Reload session', 'सत्र लोड करें')}</button></p> : null}
    {storageError && <p role="alert">Local draft storage unavailable. Keep this page open or copy your answer.</p>}
    {error && <p role="alert" className="lg-well rounded-lg p-3 text-sm">{error}</p>}
    {!state && <button type="button" disabled={!canSend} className="lg-pill-primary px-5 py-2 disabled:opacity-50" onClick={() => run(s => startTeachback(id,s))}>{busy ? 'Loading…' : tr('Start TeachBack', 'TeachBack शुरू करें')}</button>}
    {current && <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr] items-start">
      <section className="lg-card rounded-2xl p-4 space-y-4 min-w-0">
        <LessonThread state={state} current={current} lang={lang} speak={speak} listening={phase !== 'idle'} />
        {current.predictionCase && <section className="lg-well p-3 rounded-xl space-y-3">
          <h2 className="font-semibold">{tr('Predict, then Run','अनुमान लगाएँ, फिर चलाएँ')}</h2>
          <p className="text-xs">{tr('Predict your own code output for this public case; the isolated runner will reveal its actual output. For built-in cases use a JSON value object such as {"value": ...} or {"error": ...}.','इस सार्वजनिक उदाहरण के लिए अपने कोड आउटपुट का अनुमान लगाएँ। रनर वास्तविक आउटपुट दिखाएगा। बिल्ट-इन उदाहरण के लिए JSON value या error ऑब्जेक्ट लिखें।')}</p>
          <pre className="code-editor overflow-auto text-xs whitespace-pre-wrap break-words">{typeof current.predictionCase.input === 'string' ? current.predictionCase.input : JSON.stringify(current.predictionCase.input,null,2)}</pre>
          {!current.prediction ? <><label className="text-sm block">{tr('Your prediction','आपका अनुमान')}<textarea rows={3} maxLength={2000} className="lg-input w-full mt-1 p-2 rounded-lg" value={prediction} disabled={busy} onChange={e => editPrediction(e.target.value)}/></label><button className="lg-pill-primary px-4 py-2 text-xs disabled:opacity-50" disabled={!canSend || !prediction.trim()} onClick={() => run(s=>predictTeachback(id,state.version,prediction,s))}>{busy ? tr('Running…','चल रहा है…') : tr('Lock prediction & run','अनुमान लॉक करें और चलाएँ')}</button></> :
            <div className="space-y-2 text-xs"><p>{tr('Prediction','अनुमान')}: <span className="break-words">{current.prediction.predicted}</span></p><pre className="whitespace-pre-wrap break-words">{current.prediction.output || tr('(No stdout)','(कोई आउटपुट नहीं)')}</pre><strong>{current.prediction.matches === true ? tr('Matched actual output','आउटपुट मेल खाता है') : current.prediction.matches === false ? tr('Different output — explain why','आउटपुट अलग है — कारण समझाएँ') : tr('Not comparable — explain what happened','तुलना संभव नहीं — कारण समझाएँ')}</strong><p>{current.prediction.engine} · {tr('Exit status','निकास स्थिति')} {current.prediction.status}</p></div>}
        </section>}
        <AnswerDock lang={lang} answer={answer} edit={edit} onPaste={onPaste} phase={phase} busy={busy} canSend={canSend} predictionPending={predictionPending}
          voiceAvailable={Boolean(speechRecognitionConstructor() && online)} onVoice={() => { window.speechSynthesis?.cancel(); if (phase === 'idle') voice.current.start(state.version, lang); else voice.current.stop(); }}
          onSubmit={() => { window.speechSynthesis?.cancel(); run(s=>answerTeachback(id,state.version,answer,s,{focusLine,pasteCount})); }} />
      </section>
      <CodeBoard code={state.codeBoard} selected={focusLine} onSelect={selectLine} disabled={busy || phase !== 'idle'} lang={lang}/>
    </div>}
    {!state?.complete && <section className="lg-card rounded-xl p-4"><button type="button" className="lg-pill px-3 py-2 text-sm" onClick={toggleCamera}>{camera ? tr('Stop camera','कैमरा बंद करें') : tr('Optional camera preview','वैकल्पिक कैमरा प्रीव्यू')}</button><p className="text-xs mt-2">{tr('Local preview only; no recording, upload or face scoring. Camera is not required.', 'केवल स्थानीय प्रीव्यू; रिकॉर्डिंग, अपलोड या चेहरे का स्कोर नहीं। कैमरा आवश्यक नहीं।')}</p>{camera && <video ref={video} autoPlay muted playsInline className="mt-3 w-full max-w-xs rounded-lg" />}</section>}
    {state?.complete && <><TeachBackReport evidence={state} detailed /><section className="lg-card rounded-xl p-4 space-y-3"><h2 className="font-semibold">{tr('Linked TeachBack credential','लिंक किया TeachBack प्रमाणपत्र')}</h2><p className="text-xs">{tr('Publish your Skill Proof Card to share this additional evidence anonymously, if scores are still unlocked and not reviewed.','स्कोर लॉक या समीक्षा से पहले पूरक साक्ष्य साझा करने के लिए स्किल प्रूफ कार्ड प्रकाशित करें।')}</p><textarea readOnly className="lg-input w-full p-2 text-xs" rows={3} value={state.token}/><div className="flex flex-wrap gap-2"><button className="lg-pill px-3 py-2 text-xs" onClick={() => navigator.clipboard.writeText(state.token).catch(() => setError('Copy manually'))}>{tr('Copy token','टोकन कॉपी करें')}</button><button className="lg-pill-primary px-3 py-2 text-xs" onClick={verify}>{tr('Verify link','लिंक सत्यापित करें')}</button><Link className="lg-pill px-3 py-2 text-xs" to="/candidate/proof-card">{tr('Publish via Proof Card','प्रूफ कार्ड से प्रकाशित करें')}</Link></div><p role="status" className="text-xs">{verification}</p></section></>}
  </div>;
}
