import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';

const STEPS = [
  { key: 'task', label: 'Task brief', to: '/candidate/task' },
  { key: 'workspace', label: 'Workspace', to: '/candidate/workspace' },
  { key: 'viva', label: 'Live viva', to: '/candidate/viva' },
  { key: 'proof', label: 'Proof card', to: '/candidate/proof-card' },
];

export default function StepRail({ current }) {
  const activeIdx = Math.max(
    0,
    STEPS.findIndex((s) => s.key === current)
  );
  const progressPct = (activeIdx / (STEPS.length - 1)) * 100;

  return (
    <nav
      aria-label="Candidate assessment progress"
      className="mb-5 rounded-xl border border-[#E4E4E7] bg-white px-5 py-3.5 dark:border-[#222226] dark:bg-[#141417]"
    >
      <div className="relative flex items-center justify-between gap-2">
        <div
          aria-hidden="true"
          className="absolute inset-x-4 top-3 h-px bg-[#E4E4E7] dark:bg-[#222226]"
        />
        <div
          aria-hidden="true"
          className="absolute left-4 top-3 h-px bg-[#059669] transition-[transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-[#10B981]"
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
              className="relative z-10 flex flex-col items-center gap-1.5 rounded-md px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40"
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-medium transition-colors ${
                  isComplete
                    ? 'border-[#059669] bg-[#059669] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#0A0A0B]'
                    : isActive
                    ? 'border-[#18181B] bg-white text-[#18181B] dark:border-[#F4F4F5] dark:bg-[#141417] dark:text-[#F4F4F5]'
                    : 'border-[#E4E4E7] bg-[#F6F6F7] text-[#64748B] dark:border-[#222226] dark:bg-[#111113] dark:text-[#8A8A93]'
                }`}
              >
                {isComplete ? (
                  <Check className="h-3 w-3" strokeWidth={2.25} aria-hidden="true" />
                ) : (
                  <span className="tabular-nums">{idx + 1}</span>
                )}
              </span>
              <span
                className={`text-[11px] font-medium whitespace-nowrap ${
                  isActive
                    ? 'text-[#18181B] dark:text-[#F4F4F5]'
                    : isComplete
                    ? 'text-[#059669] dark:text-[#10B981]'
                    : 'text-[#64748B] dark:text-[#8A8A93]'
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
