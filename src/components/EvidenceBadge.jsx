import { CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';

const STYLES = {
  verified: {
    className:
      'border-emerald-200/90 bg-emerald-50 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/12 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  flagged: {
    className:
      'border-amber-300/90 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/12 dark:text-amber-200',
    Icon: AlertTriangle,
  },
  cleared: {
    className:
      'border-sky-200/90 bg-sky-50 text-sky-800 dark:border-sky-500/25 dark:bg-sky-500/12 dark:text-sky-300',
    Icon: ShieldCheck,
  },
};

export default function EvidenceBadge({ status = 'verified', label }) {
  const { t } = useI18n();
  const normalized = STYLES[status] ? status : 'verified';
  const { className, Icon } = STYLES[normalized];
  const displayLabel = label || t.badges[normalized];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
      <span>{displayLabel}</span>
    </span>
  );
}
