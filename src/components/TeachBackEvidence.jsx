import { useEffect, useState } from 'react';
import { getPublishedTeachback, TEACHBACK_ENABLED } from '../services/api';
import { useI18n } from '../hooks/useI18n';

export function TeachBackReport({ evidence, detailed = false }) {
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
    {evidence.rounds.map(round => <div key={round.name} className="border-t border-current/10 pt-2">
      <strong>{label(round.name)}</strong>
      {detailed && round.question && <p className="mt-1">{round.question[lang] || round.question.en}</p>}
      {round.criteria.map(criterion => <div key={criterion.criterion} className="mt-1 text-xs">
        <div className="flex justify-between gap-2"><span>{label(criterion.criterion)}</span><strong>{criterion.points}/{criterion.max}</strong></div>
        {detailed && criterion.quote && <blockquote className="mt-1 pl-2 border-l-2 border-[#eb5e28] whitespace-pre-wrap break-words">“{criterion.quote}”</blockquote>}
      </div>)}
    </div>)}
  </div>;
}

export default function TeachBackEvidence({ candidate, detailed = false }) {
  if (!TEACHBACK_ENABLED || !candidate?.reviewerDecision?.teachbackSubmissionId) return null;
  return <EvidenceLoader key={candidate.id + ':' + candidate.reviewerDecision.teachbackSubmissionId} id={candidate.id} detailed={detailed} />;
}
function EvidenceLoader({ id, detailed }) {
  const { lang } = useI18n();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('idle');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!attempt) return;
    const controller = new AbortController();
    setStatus('loading');
    getPublishedTeachback(id, controller.signal).then(res => {
      if (!controller.signal.aborted) { setData(res.evidence); setStatus('done'); }
    }).catch(() => { if (!controller.signal.aborted) setStatus('error'); });
    return () => controller.abort();
  }, [attempt, id]);
  return <div className="mt-3">
    {data ? <TeachBackReport evidence={data} detailed={detailed} /> :
      <button type="button" disabled={status === 'loading'} className="lg-pill px-3 py-1.5 text-xs" onClick={() => setAttempt(n => n+1)}>
        {status === 'loading' ? (lang === 'hi' ? 'लोड हो रहा है…' : 'Loading…') : status === 'error' ? (lang === 'hi' ? 'फिर कोशिश करें' : 'Retry TeachBack') : status === 'done' ? (lang === 'hi' ? 'साक्ष्य उपलब्ध नहीं' : 'Evidence unavailable · retry') : (lang === 'hi' ? 'TeachBack साक्ष्य' : 'View TeachBack evidence')}
      </button>}
  </div>;
}
