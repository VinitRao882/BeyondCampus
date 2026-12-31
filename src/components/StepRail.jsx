import { TEACHBACK_ENABLED } from '../services/api';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useBeyondCampus } from '../hooks/useBeyondCampusState';
import { assessmentProgress } from '../services/workflowRules';
import { useI18n } from '../hooks/useI18n';

const STEPS = [
  { key: 'task', to: '/candidate/task' },
  { key: 'workspace', to: '/candidate/workspace' },
  { key: 'viva', to: '/candidate/viva' },
  { key: 'proof', to: '/candidate/proof-card' },
];

export default function StepRail({ current }) {
  const { t, lang } = useI18n();
  const activeIdx = Math.max(0, STEPS.findIndex((s) => s.key === current));
  const { liveSession } = useBeyondCampus();
  const completed = assessmentProgress(liveSession);
  const progressPct = Math.min(completed.filter(Boolean).length, STEPS.length - 1) / (STEPS.length - 1) * 100;

  return (
    <nav aria-label="Candidate assessment progress" className="lg-card mb-5 rounded-xl px-5 py-3.5">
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
          return (
            <Link
              key={step.key}
              to={step.to}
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
                className={`text-[11px] font-medium whitespace-nowrap ${
                  isActive || isComplete ? 'text-[#252422] dark:text-[#fffcf2]' : 'text-[#6a655e] dark:text-[#928c84]'
                }`}
              >
                {t.shell.steps[step.key]}
              </span>
            </Link>
          );
        })}
      </div>
      {TEACHBACK_ENABLED && completed[3] && <div className="mt-3 pt-2 border-t border-current/10 text-right"><Link to="/candidate/teachback" className="lg-pill px-3 py-1 text-xs">{lang === 'hi' ? 'वैकल्पिक TeachBack' : 'Optional TeachBack'} →</Link></div>}
    </nav>
  );
}
