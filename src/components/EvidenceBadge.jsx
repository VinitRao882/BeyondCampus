import { useI18n } from '../hooks/useI18n';

const STYLES = {
  verified: {
    pill: 'border-[#059669]/30 bg-gradient-to-b from-[#10B981]/20 to-[#059669]/10 text-[#047857] shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] dark:border-[#34D399]/30 dark:from-[#10B981]/25 dark:to-[#10B981]/10 dark:text-[#6EE7B7] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]',
    dot: 'bg-[#059669] dark:bg-[#34D399]',
  },
  flagged: {
    pill: 'border-[#D97706]/30 bg-gradient-to-b from-[#FBBF24]/22 to-[#D97706]/10 text-[#B45309] shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] dark:border-[#FBBF24]/30 dark:from-[#F59E0B]/24 dark:to-[#F59E0B]/10 dark:text-[#FDE68A] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]',
    dot: 'bg-[#D97706] dark:bg-[#FBBF24]',
  },
  cleared: {
    pill: 'border-[#0284C7]/30 bg-gradient-to-b from-[#38BDF8]/22 to-[#0284C7]/10 text-[#0369A1] shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] dark:border-[#7DD3FC]/30 dark:from-[#38BDF8]/24 dark:to-[#38BDF8]/10 dark:text-[#BAE6FD] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]',
    dot: 'bg-[#0284C7] dark:bg-[#7DD3FC]',
  },
  failed: {
    pill: 'border-[#E11D48]/30 bg-gradient-to-b from-[#FB7185]/22 to-[#E11D48]/10 text-[#BE123C] shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] dark:border-[#FDA4AF]/30 dark:from-[#F43F5E]/24 dark:to-[#F43F5E]/10 dark:text-[#FECDD3] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]',
    dot: 'bg-[#E11D48] dark:bg-[#FB7185]',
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
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap backdrop-blur-md ${pill}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
      <span>{displayLabel}</span>
    </span>
  );
}
