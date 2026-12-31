export default function AnswerDock({ lang, answer, edit, onPaste, phase, busy, canSend, voiceAvailable, onVoice, onSubmit, predictionPending }) {
  const tr = (en, hi) => lang === 'hi' ? hi : en;
  return <div className="lg-card rounded-xl p-4 space-y-3">
    <label className="block text-sm">{tr('Your explanation','आपका स्पष्टीकरण')}
      <textarea className="lg-input mt-2 w-full rounded-xl p-3" rows={5} maxLength={6000} value={answer} disabled={busy || phase !== 'idle' || predictionPending} onPaste={onPaste} onChange={e => edit(e.target.value)} />
    </label>
    <div className="flex flex-wrap gap-2 sticky bottom-2">
      <button type="button" className="lg-pill px-4 py-2 text-sm" disabled={busy || !voiceAvailable || predictionPending} onClick={onVoice}>{phase === 'idle' ? tr('Voice input','वॉइस इनपुट') : tr('Stop voice','आवाज़ रोकें')}</button>
      <button type="button" className="lg-pill-primary px-4 py-2 text-sm disabled:opacity-50" disabled={!canSend || !answer.trim() || predictionPending} onClick={onSubmit}>{busy ? tr('Evaluating…','मूल्यांकन…') : tr('Submit round','राउंड भेजें')}</button>
    </div>
    <p className="text-xs opacity-75">{tr('Only submitted text goes to the assessment service. Browser speech recognition may use its own online service. Avoid personal details; use synthetic examples.','केवल सबमिट टेक्स्ट मूल्यांकन सेवा को भेजा जाता है। ब्राउज़र आवाज़ पहचान ऑनलाइन सेवा उपयोग कर सकता है। निजी जानकारी न दें।')}</p>
  </div>;
}
