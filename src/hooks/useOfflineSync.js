import { useEffect, useState, useRef, useCallback } from 'react';
import { get, set } from 'idb-keyval';

const STORAGE_PREFIX = 'beyondcampus:checkpoint:';

/**
 * Offline-resilient IndexedDB checkpoint hook.
 * Automatically persists { taskId, code, telemetryLogs, updatedAt } every 5s
 * and listens for browser online/offline transitions.
 */
export function useOfflineSync({ taskId, code, telemetryLogs, onRestore }) {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncStatus, setSyncStatus] = useState(() =>
    typeof navigator !== 'undefined' && !navigator.onLine
      ? 'saved-local'
      : 'synced'
  );
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [restoredFromCache, setRestoredFromCache] = useState(false);

  const latestRef = useRef({ taskId, code, telemetryLogs });
  const restoredTaskRef = useRef(null);

  useEffect(() => {
    latestRef.current = { taskId, code, telemetryLogs };
  }, [taskId, code, telemetryLogs]);

  // Listen to online / offline reconnect events
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setSyncStatus('synced');
    };
    const handleOffline = () => {
      setIsOnline(false);
      setSyncStatus('saved-local');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Restore saved checkpoint from IndexedDB once per taskId
  useEffect(() => {
    if (!taskId || restoredTaskRef.current === taskId) return;


    let cancelled = false;
    (async () => {
      try {
        const saved = await get(`${STORAGE_PREFIX}${taskId}`);
        if (!cancelled) restoredTaskRef.current = taskId;
        if (!cancelled && saved && typeof saved.code === 'string') {
          setLastSavedAt(saved.updatedAt || null);
          setRestoredFromCache(true);
          if (onRestore) onRestore(saved);
        }
      } catch {
        // IndexedDB unavailable (e.g., strict private mode); fail silently
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [taskId, onRestore]);

  const saveCheckpoint = useCallback(async () => {
    const { taskId: id, code: currentCode, telemetryLogs: logs } = latestRef.current;
    if (!id || restoredTaskRef.current !== id) return;

    const payload = {
      taskId: id,
      code: currentCode,
      telemetryLogs: logs,
      updatedAt: new Date().toISOString(),
    };

    setSyncStatus('saving');
    try {
      await set(`${STORAGE_PREFIX}${id}`, payload);
      setLastSavedAt(payload.updatedAt);
      setSyncStatus(navigator.onLine ? 'synced' : 'saved-local');
    } catch {
      setSyncStatus('error');
    }
  }, []);

  // Auto-save checkpoint every 5 seconds
  useEffect(() => {
    if (!taskId) return;
    const timer = window.setInterval(saveCheckpoint, 5000);
    const flush = () => { if (document.visibilityState === 'hidden') saveCheckpoint(); };
    document.addEventListener('visibilitychange', flush);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', flush);
      saveCheckpoint();
    };
  }, [taskId, saveCheckpoint]);

  return {
    isOnline,
    syncStatus,
    lastSavedAt,
    restoredFromCache,
    saveNow: saveCheckpoint,
  };
}
