import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';

const STEPS = [
  { key: 'task', label: 'Task brief', to: '/candidate/task' },
  { key: 'workspace', label: 'Workspace', to: '/candidate/workspace' },
  { key: 'viva', label: 'Live viva', to: '/candidate/viva' },
  { key: 'proof', label: 'Proof card', to: '/candidate/proof-card' },
];

/**
 * Horizontal progress stepper inspired by the clean emerald track rail.
 */
export default function StepRail({ current }) {
  const activeIdx = Math.max(
    0,
    STEPS.findIndex((s) => s.key === current)
  );
  const progressPct = (activeIdx / (STEPS.length - 1)) * 100;

  return (
    <nav
      aria-label="Candidate assessment progress"
      className="mb-6 rounded-2xl border border-slate-900/[0.08] bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/[0.09] dark:bg-[#111926] dark:shadow-none"
    >
      <div className="relative flex items-center justify-between gap-2">
        <div
          aria-hidden="true"
          className="absolute inset-x-4 top-3.5 h-[2px] rounded-full bg-slate-200 dark:bg-white/10"
        />
        <div
          aria-hidden="true"
          className="absolute left-4 top-3.5 h-[2px] rounded-full bg-[#059669] transition-[transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-[#10B981]"
          style={{
            width: 'calc(100% - 2rem)',
            transformOrigin: 'left center',
            transform: `scaleX(${progressPct / 100})`,
          }}
        />

        {STEPS.map((step, idx) => {
          const isComplete = idx < activeIdx;
          const isActive = idx === activeIdx;
          return (
            <Link
              key={step.key}
              to={step.to}
              aria-current={isActive ? 'step' : undefined}
              className="group relative z-10 flex flex-col items-center gap-2 rounded-lg px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B]/40 dark:focus-visible:ring-emerald-400/40"
            >
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-medium transition-colors duration-150 ${
                  isComplete
                    ? 'border-[#064E3B] bg-[#064E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#042F2E]'
                    : isActive
                    ? 'border-[#064E3B] bg-white text-[#064E3B] ring-4 ring-[#059669]/15 dark:border-[#34D399] dark:bg-[#111926] dark:text-[#34D399] dark:ring-emerald-500/20'
                    : 'border-slate-300 bg-white text-slate-500 group-hover:border-slate-400 dark:border-white/15 dark:bg-[#111926] dark:text-[#8896AA] dark:group-hover:border-white/30'
                }`}
              >
                {isComplete ? (
                  <Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <span className="tabular-nums">{idx + 1}</span>
                )}
              </span>
              <span
                className={`text-xs font-medium whitespace-nowrap ${
                  isActive
                    ? 'text-slate-900 dark:text-[#EEF2F6]'
                    : isComplete
                    ? 'text-[#064E3B] dark:text-emerald-300'
                    : 'text-slate-500 dark:text-[#8896AA]'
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
