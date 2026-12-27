import { useI18n } from '../hooks/useI18n';

const STYLES = {
  verified: {
    pill: 'border-[#f39f7e] bg-[#fbdfd4] text-[#97350e] dark:border-[#97350e] dark:bg-[#321205] dark:text-[#f7bfa9]',
    dot: 'bg-[#eb5e28] dark:bg-[#ef7f53]',
  },
  flagged: {
    pill: 'border-dashed border-[#ca4713] bg-[#fffdf6] text-[#652309] dark:border-[#ef7f53] dark:bg-[#252422] dark:text-[#f39f7e]',
    dot: 'bg-[#ca4713] dark:bg-[#ef7f53]',
  },
  cleared: {
    pill: 'border-[#ccc5b9] bg-[#eae8e3] text-[#403d39] dark:border-[#6a655e] dark:bg-[#272523] dark:text-[#dbd9d6]',
    dot: 'bg-[#6a655e] dark:bg-[#ccc5b9]',
  },
  failed: {
    pill: 'border-[#e0dcd4] bg-[#f5f3f1] text-[#6a655e] dark:border-[#34312e] dark:bg-[#161615] dark:text-[#928c84]',
    dot: 'bg-[#ab9f8b] dark:bg-[#6a655e]',
  },
};

export default function EvidenceBadge({ status = 'verified', label }) {
  const { t } = useI18n();
  const normalized = STYLES[status] ? status : 'verified';
  const { pill, dot } = STYLES[normalized];
  const displayLabel =
    label || t.badges[normalized] || (normalized === 'failed' ? 'Below cutoff' : 'Verified');

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${pill}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
      <span>{displayLabel}</span>
    </span>
  );
}
