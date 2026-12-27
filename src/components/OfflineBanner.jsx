import { CloudOff } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';

export default function OfflineBanner({ isOnline }) {
  const { t } = useI18n();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-[#D97706]/30 bg-[#D97706]/10 px-4 py-2 text-[#92400E] dark:border-[#F59E0B]/25 dark:bg-[#F59E0B]/10 dark:text-[#FCD34D]"
    >
      <div className="flex items-center justify-center gap-2 text-xs font-medium">
        <CloudOff className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        <span>{t.status.offline}</span>
      </div>
    </div>
  );
}
