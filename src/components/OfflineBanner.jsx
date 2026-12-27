import { useEffect, useState } from 'react';
import { CloudOff } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';

export default function OfflineBanner() {
  const { t } = useI18n();
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-amber-950"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-center gap-2 text-xs font-medium sm:text-sm">
        <CloudOff className="h-4 w-4 shrink-0 text-amber-700" />
        <span>{t.status.offline}</span>
      </div>
    </div>
  );
}
