import { useI18n } from '../hooks/useI18n';

const STYLES = {
  verified: {
    pill: 'border-[#000000] bg-[#000000] text-[#e4e4e4] dark:border-[#e4e4e4] dark:bg-[#e4e4e4] dark:text-[#000000]',
    dot: 'bg-[#e4e4e4] dark:bg-[#000000]',
  },
  flagged: {
    pill: 'border-dashed border-[#464646] bg-[#e1e1e1] text-[#111111] dark:border-[#8f8f8f] dark:bg-[#111111] dark:text-[#e1e1e1]',
    dot: 'bg-[#343434] dark:bg-[#cacaca]',
  },
  cleared: {
    pill: 'border-[#696969] bg-[#d6d6d6] text-[#111111] dark:border-[#575757] dark:bg-[#232323] dark:text-[#d6d6d6]',
    dot: 'bg-[#575757] dark:bg-[#a7a7a7]',
  },
  failed: {
    pill: 'border-[#bcbcbc] bg-[#f0f0f0] text-[#575757] dark:border-[#343434] dark:bg-[#0b0b0b] dark:text-[#7a7a7a]',
    dot: 'bg-[#7a7a7a] dark:bg-[#575757]',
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
