import { TEACHBACK_ENABLED, USE_MOCK_API } from '../services/api';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useBeyondCampus } from '../hooks/useBeyondCampusState';
import { assessmentJourney, candidateStageBlock, isPublishedAssessment } from '../services/workflowRules';
import { useI18n } from '../hooks/useI18n';

import { ASSESSMENT_STEPS as STEPS, candidateJourneyGuide } from '../services/navigationLabels';

export default function StepRail({ current }) {
  const { t, lang } = useI18n();
  const activeIdx = Math.max(0, STEPS.findIndex((s) => s.key === current));
  const { liveSession, candidates, roundReady } = useBeyondCampus();
  const published = roundReady ? isPublishedAssessment(liveSession, candidates.find(c => c.id === liveSession.candidateId), USE_MOCK_API) : liveSession.publishedToReview;
  const completed = assessmentJourney({ ...liveSession, publishedToReview: published });
  const progressPct = Math.max(0, completed.lastIndexOf(true)) / (STEPS.length - 1) * 100;

  return (
    <nav aria-label={lang === 'hi' ? 'मूल्यांकन की प्रगति' : 'Candidate assessment progress'} className="lg-card mb-5 rounded-xl px-2 sm:px-5 py-3.5">
      <div className="relative flex items-center justify-between gap-2">
        <div aria-hidden="true" className="absolute inset-x-4 top-3 h-px bg-[#e0dcd4] dark:bg-[#34312e]" />
        <div
          aria-hidden="true"
          className="absolute left-4 top-3 h-px bg-[#eb5e28] transition-[transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ width: 'calc(100% - 2rem)', transformOrigin: 'left center', transform: `scaleX(${progressPct / 100})` }}
        />

        {STEPS.map((step, idx) => {
          const isComplete = completed[idx];
          const isActive = idx === activeIdx;
          const block = candidateStageBlock(liveSession, step.to, lang);
          const Step = block ? 'span' : Link;
          return (
            <Step
              key={step.key}
              {...(block ? { role: 'link', 'aria-disabled': true, title: block, 'aria-label': t.shell.steps[step.key] + ' — ' + block } : { to: step.to })}
              aria-current={isActive ? 'step' : undefined}
              className="relative z-10 flex flex-col items-center gap-1.5 rounded-md px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28]"
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-semibold transition-colors ${
                  isComplete
                    ? 'border-[#eb5e28] bg-[#eb5e28] text-[#fffcf2]'
                    : isActive
                    ? 'border-[#eb5e28] bg-[#fffefc] text-[#eb5e28] dark:bg-[#1e1d1b] dark:text-[#ef7f53]'
                    : 'border-[#d6d0c6] bg-[#f5f3f1] text-[#6a655e] dark:border-[#403d39] dark:bg-[#161615] dark:text-[#928c84]'
                }`}
              >
                {isComplete ? <Check className="h-3 w-3" strokeWidth={2.25} aria-hidden="true" /> : <span className="tabular-nums">{idx + 1}</span>}
              </span>
              <span
                className={`text-[10px] sm:text-[11px] font-medium text-center break-words ${
                  isActive || isComplete ? 'text-[#252422] dark:text-[#fffcf2]' : 'text-[#6a655e] dark:text-[#928c84]'
                }`}
              >
                {t.shell.steps[step.key]}
              </span>
            </Step>
          );
        })}
      </div>
      <p className="mt-3 text-center text-xs font-medium" role="status">{candidateJourneyGuide(completed, lang)}</p>
      {TEACHBACK_ENABLED && completed[3] && <div className="mt-3 pt-2 border-t border-current/10 text-right"><Link to="/candidate/teachback" className="lg-pill px-3 py-1 text-xs">{lang === 'hi' ? 'वैकल्पिक TeachBack' : 'Optional TeachBack'} →</Link></div>}
    </nav>
  );
}
