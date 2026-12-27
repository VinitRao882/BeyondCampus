import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';

const STEPS = [
  { key: 'task', label: 'Task brief', to: '/candidate/task' },
  { key: 'workspace', label: 'Workspace', to: '/candidate/workspace' },
  { key: 'viva', label: 'Live viva', to: '/candidate/viva' },
  { key: 'proof', label: 'Proof card', to: '/candidate/proof-card' },
];

export default function StepRail({ current }) {
  const activeIdx = Math.max(0, STEPS.findIndex((s) => s.key === current));
  const progressPct = (activeIdx / (STEPS.length - 1)) * 100;

  return (
    <nav aria-label="Candidate assessment progress" className="lg-card mb-5 rounded-xl px-5 py-3.5">
      <div className="relative flex items-center justify-between gap-2">
        <div aria-hidden="true" className="absolute inset-x-4 top-3 h-px bg-[#bcbcbc] dark:bg-[#232323]" />
        <div
          aria-hidden="true"
          className="absolute left-4 top-3 h-px bg-[#000000] transition-[transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-[#e4e4e4]"
          style={{ width: 'calc(100% - 2rem)', transformOrigin: 'left center', transform: `scaleX(${progressPct / 100})` }}
        />

        {STEPS.map((step, idx) => {
          const isComplete = idx < activeIdx;
          const isActive = idx === activeIdx;
          return (
            <Link
              key={step.key}
              to={step.to}
              aria-current={isActive ? 'step' : undefined}
              className="relative z-10 flex flex-col items-center gap-1.5 rounded-md px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#575757]"
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-semibold transition-colors ${
                  isComplete
                    ? 'border-[#000000] bg-[#000000] text-[#e4e4e4] dark:border-[#e4e4e4] dark:bg-[#e4e4e4] dark:text-[#000000]'
                    : isActive
                    ? 'border-[#000000] bg-[#ffffff] text-[#000000] dark:border-[#e4e4e4] dark:bg-[#111111] dark:text-[#e4e4e4]'
                    : 'border-[#9a9a9a] bg-[#e1e1e1] text-[#575757] dark:border-[#343434] dark:bg-[#0b0b0b] dark:text-[#7a7a7a]'
                }`}
              >
                {isComplete ? <Check className="h-3 w-3" strokeWidth={2.25} aria-hidden="true" /> : <span className="tabular-nums">{idx + 1}</span>}
              </span>
              <span
                className={`text-[11px] font-medium whitespace-nowrap ${
                  isActive || isComplete ? 'text-[#000000] dark:text-[#e4e4e4]' : 'text-[#575757] dark:text-[#7a7a7a]'
                }`}
              >
                {step.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
