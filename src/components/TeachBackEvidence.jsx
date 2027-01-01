import { useEffect, useState } from 'react';
import { getPublishedTeachback, reviewTeachback, TEACHBACK_ENABLED } from '../services/api';
import { useBeyondCampus } from '../hooks/useBeyondCampusState';
import { useI18n } from '../hooks/useI18n';

export function TeachBackReport({ evidence, detailed = false, onReview, reviewBusy }) {
  const { lang } = useI18n();
  const tr = (en, hi) => lang === 'hi' ? hi : en;
  const labels = {
    'Teach': 'सिखाएँ', 'Correct': 'सुधारें', 'Apply': 'लागू करें',
    'Technical accuracy': 'तकनीकी सटीकता', 'Explanation and reasoning': 'स्पष्टीकरण और तर्क',
    'Identifies misconception': 'गलत धारणा पहचानना', 'Explains correction': 'सुधार समझाना',
    'Applies concept to new case': 'नए उदाहरण में प्रयोग', 'Justifies outcome': 'परिणाम का तर्क',
  };
  const label = name => lang === 'hi' ? labels[name] || name : name;
  return <div className="lg-well rounded-xl p-4 text-sm space-y-3">
    <div className="flex flex-wrap justify-between gap-2"><strong>TeachBack AI · {evidence.score}/100</strong><span>{tr('Gemini · supplementary evidence', 'Gemini · पूरक साक्ष्य')}</span></div>
    <p className="text-xs opacity-75">{tr('AI-assisted evidence for human review. Does not change the 70:30 rubric, integrity flags or shortlist.', 'मानव समीक्षा के लिए AI साक्ष्य। 70:30 स्कोर, फ्लैग या शॉर्टलिस्ट नहीं बदलते।')}</p>
    {evidence.rounds.map((round, roundIndex) => <div key={round.name} className="border-t border-current/10 pt-2">
      <strong>{label(round.name)}</strong>
      {detailed && round.question && <p className="mt-1">{round.question[lang] || round.question.en}</p>}
      {detailed && round.answer && <div className="mt-2 rounded-lg border border-current/10 p-3 text-sm whitespace-pre-wrap break-words"><strong className="block text-xs mb-1">{tr('Redacted answer','संपादित उत्तर')}</strong>{round.answer}</div>}
      {detailed && round.reflection && <p className="text-xs mt-2">{tr('Learner reflection','AI विद्यार्थी की समझ')}: {round.reflection[lang] || round.reflection.en}</p>}
      {detailed && round.focusLine && <p className="text-xs mt-1">{tr('Referenced line','संदर्भ पंक्ति')} {round.focusLine}</p>}
      {detailed && round.pasteCount > 0 && <p className="text-xs mt-1">{tr('Client-reported paste events (advisory)','ब्राउज़र पेस्ट घटनाएँ (सलाह मात्र)')}: {round.pasteCount}</p>}
      {detailed && round.prediction && <div className="lg-card rounded-lg p-2 mt-2 text-xs space-y-1"><strong>{tr('Prediction evidence','अनुमान साक्ष्य')}</strong><pre className="whitespace-pre-wrap break-words">{JSON.stringify(round.prediction.input,null,2)}</pre><p className="break-words">{tr('Predicted','अनुमान')}: {round.prediction.predicted}</p><p className="break-words">{tr('Actual','वास्तविक')}: {round.prediction.output}</p><p>{round.prediction.engine} · {round.prediction.matches === true ? tr('Matched','मेल खाता है') : round.prediction.matches === false ? tr('Different','अलग') : tr('Not comparable','तुलना संभव नहीं')}</p></div>}
      {round.criteria.map((criterion, criterionIndex) => <div key={criterion.criterion} className="mt-1 text-xs">
        <div className="flex justify-between gap-2"><span>{label(criterion.criterion)}</span><strong>{criterion.points}/{criterion.max}</strong></div>
        {criterion.needsReview && <p className="text-xs text-[#eb5e28]">{tr("AI quote could not be substantiated; human review suggested.","AI उद्धरण पुष्ट नहीं; मानव समीक्षा सुझाई गई।")}</p>}
        {detailed && criterion.quote && <blockquote className="mt-1 pl-2 border-l-2 border-[#eb5e28] whitespace-pre-wrap break-words">“{criterion.quote}”</blockquote>}
        {onReview && <div className="mt-2 flex gap-2 flex-wrap">{[true,false].map(agree => <button type="button" key={String(agree)} disabled={reviewBusy} aria-pressed={evidence.review?.[roundIndex+':'+criterionIndex] === agree} onClick={() => onReview(roundIndex,criterionIndex,agree)} className={'lg-pill px-2 py-1 text-xs '+(evidence.review?.[roundIndex+':'+criterionIndex]===agree?'font-bold border-[#eb5e28]':'')}>{agree?tr('Agree','सहमत'):tr('Disagree','असहमत')}</button>)}</div>}
      </div>)}
    </div>)}
  </div>;
}

export default function TeachBackEvidence({ candidate, detailed = false }) {
  const decision = candidate?.reviewerDecision;
  if (!TEACHBACK_ENABLED || !(decision?.hasTeachback || decision?.teachbackSubmissionId)) return null;
  return <EvidenceLoader summary={candidate.reviewerDecision.teachbackScore} key={candidate.id + ':' + (decision.teachbackSubmissionId || decision.reviewedAt || decision.teachbackScore)} id={candidate.id} detailed={detailed} />;
}
function EvidenceLoader({ id, detailed, summary }) {
  const { lang } = useI18n();
  const { scoresLocked, roundId } = useBeyondCampus();
  const [data, setData] = useState(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [status, setStatus] = useState('idle');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!attempt) return;
    const controller = new AbortController();
    setStatus('loading');
    getPublishedTeachback(id, controller.signal, roundId).then(res => {
      if (!controller.signal.aborted) { setData(res.evidence); setStatus('done'); }
    }).catch(() => { if (!controller.signal.aborted) setStatus('error'); });
    return () => controller.abort();
  }, [attempt, id, roundId]);
  async function review(roundIndex,criterionIndex,agree) {
    setReviewBusy(true); setReviewError('');
    try { const result = await reviewTeachback(id,{version:data.version,roundIndex,criterionIndex,agree}, undefined, roundId); setData(d=>({...d,...result})); }
    catch { setReviewError(lang === 'hi' ? 'समीक्षा अपडेट नहीं हुई। फिर कोशिश करें।' : 'Review could not be saved. Reload evidence and retry.'); }
    finally { setReviewBusy(false); }
  }
  return <div className="mt-3">
    {reviewError && <p role="alert" className="text-xs">{reviewError} <button className="underline" onClick={()=>{setData(null);setAttempt(n=>n+1);setReviewError('');}}>Reload</button></p>}
    {data ? <TeachBackReport evidence={data} detailed={detailed} onReview={detailed && !scoresLocked ? review : undefined} reviewBusy={reviewBusy} /> :
      <button type="button" disabled={status === 'loading'} className="lg-pill px-3 py-1.5 text-xs" onClick={() => setAttempt(n => n+1)}>
        {status === 'loading' ? (lang === 'hi' ? 'लोड हो रहा है…' : 'Loading…') : status === 'error' ? (lang === 'hi' ? 'फिर कोशिश करें' : 'Retry TeachBack') : status === 'done' ? (lang === 'hi' ? 'साक्ष्य उपलब्ध नहीं' : 'Evidence unavailable · retry') : (Number.isFinite(summary) ? 'TeachBack '+summary+'/100 · '+(lang === 'hi' ? 'पूरक' : 'supplementary') : (lang === 'hi' ? 'TeachBack साक्ष्य' : 'View TeachBack evidence'))}
      </button>}
  </div>;
}
