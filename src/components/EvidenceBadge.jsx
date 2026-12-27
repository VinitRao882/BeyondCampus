import { useI18n } from '../hooks/useI18n';

const STYLES = {
  verified: {
    pill: 'border-[#059669]/25 bg-[#059669]/10 text-[#047857] dark:border-[#10B981]/25 dark:bg-[#10B981]/10 dark:text-[#34D399]',
    dot: 'bg-[#059669] dark:bg-[#10B981]',
  },
  flagged: {
    pill: 'border-[#D97706]/30 bg-[#D97706]/10 text-[#B45309] dark:border-[#F59E0B]/30 dark:bg-[#F59E0B]/10 dark:text-[#FBBF24]',
    dot: 'bg-[#D97706] dark:bg-[#F59E0B]',
  },
  cleared: {
    pill: 'border-[#0284C7]/25 bg-[#0284C7]/10 text-[#0369A1] dark:border-[#38BDF8]/25 dark:bg-[#38BDF8]/10 dark:text-[#7DD3FC]',
    dot: 'bg-[#0284C7] dark:bg-[#38BDF8]',
  },
  failed: {
    pill: 'border-[#E11D48]/25 bg-[#E11D48]/10 text-[#BE123C] dark:border-[#F43F5E]/25 dark:bg-[#F43F5E]/10 dark:text-[#FDA4AF]',
    dot: 'bg-[#E11D48] dark:bg-[#F43F5E]',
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
