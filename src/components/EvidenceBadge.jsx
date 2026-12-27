import { CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';

const STYLES = {
  verified: {
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Icon: CheckCircle2,
  },
  flagged: {
    className: 'bg-amber-50 text-amber-900 border-amber-300',
    Icon: AlertTriangle,
  },
  cleared: {
    className: 'bg-blue-50 text-blue-800 border-blue-200',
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
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${className}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{displayLabel}</span>
    </span>
  );
}
