export default function LessonThread({ state, current, lang, speak, listening }) {
  const tr = (en, hi) => lang === 'hi' ? hi : en;
  const local = text => text?.[lang] || text?.en;
  return <div className="space-y-4">
    {state?.rounds?.filter(r => r.answer).map(round => <div key={round.name} className="space-y-2">
      <p className="text-xs font-semibold opacity-70">{round.name}</p>
      <div className="lg-well rounded-xl p-3 text-sm">{local(round.question)}</div>
      <div className="ml-5 rounded-xl border border-[#eb5e28]/40 p-3 text-sm whitespace-pre-wrap break-words">{round.answer}</div>
      {round.reflection && <div className="lg-well rounded-xl p-3 text-sm"><strong className="block text-xs text-[#eb5e28] mb-1">{tr('AI learner · what I understood','AI विद्यार्थी · मैंने क्या समझा')}</strong>{local(round.reflection)}</div>}
    </div>)}
    {current && <div className="lg-well rounded-xl p-4 space-y-2">
      <div className="flex justify-between gap-2"><strong className="text-sm">{tr('AI learner','AI विद्यार्थी')} · {tr(current.name, {Teach:'सिखाएँ',Correct:'सुधारें',Apply:'लागू करें'}[current.name])}</strong><button type="button" onClick={speak} disabled={!window.speechSynthesis || listening} className="lg-pill px-3 py-1 text-xs">{tr('Listen','सुनें')}</button></div>
      <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{local(current.question)}</p>
    </div>}
  </div>;
}
