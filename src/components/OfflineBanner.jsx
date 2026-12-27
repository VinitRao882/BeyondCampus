import { CloudOff } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';

export default function OfflineBanner({ isOnline }) {
  const { t } = useI18n();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-[#575757] bg-[#d6d6d6] px-4 py-2 text-[#000000] dark:border-[#343434] dark:bg-[#111111] dark:text-[#e4e4e4]"
    >
      <div className="flex items-center justify-center gap-2 text-xs font-medium">
        <CloudOff className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        <span>{t.status.offline}</span>
      </div>
    </div>
  );
}
