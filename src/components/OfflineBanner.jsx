import { CloudOff } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';

export default function OfflineBanner({ isOnline }) {
  const { t } = useI18n();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-[#f39f7e] bg-[#fbdfd4] px-4 py-2 text-[#652309] dark:border-[#97350e] dark:bg-[#321205] dark:text-[#f7bfa9]"
    >
      <div className="flex items-center justify-center gap-2 text-xs font-medium">
        <CloudOff className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        <span>{t.status.offline}</span>
      </div>
    </div>
  );
}
