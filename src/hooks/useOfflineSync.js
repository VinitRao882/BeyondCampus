import { useEffect, useState, useRef, useCallback } from 'react';
import { get, set } from 'idb-keyval';
import { useAuth } from '../context/AuthContext';

const STORAGE_PREFIX = 'beyondcampus:checkpoint:';

/**
 * Offline-resilient IndexedDB checkpoint hook.
 * Automatically persists { taskId, code, telemetryLogs, updatedAt } every 5s
 * scoped to the active user so another account on the same browser cannot see peer code.
 */
export function useOfflineSync({ taskId, code, telemetryLogs, onRestore }) {
  const { session } = useAuth();
  const userScope = session?.userId || session?.id || 'anon';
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

  const latestRef = useRef({ taskId, code, telemetryLogs, userScope });
  const restoredKeyRef = useRef(null);

  useEffect(() => {
    latestRef.current = { taskId, code, telemetryLogs, userScope };
  }, [taskId, code, telemetryLogs, userScope]);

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

  // Restore saved checkpoint from IndexedDB once per (userScope, taskId)
  useEffect(() => {
    if (!taskId) return;
    const scopedKey = `${userScope}:${taskId}`;
    if (restoredKeyRef.current === scopedKey) return;
    restoredKeyRef.current = scopedKey;
    setRestoredFromCache(false);
    setLastSavedAt(null);

    let cancelled = false;
    (async () => {
      try {
        const saved = await get(`${STORAGE_PREFIX}${scopedKey}`);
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
  }, [taskId, userScope, onRestore]);

  const saveCheckpoint = useCallback(async () => {
    const { taskId: id, code: currentCode, telemetryLogs: logs, userScope: scope } = latestRef.current;
    if (!id) return;

    const payload = {
      taskId: id,
      code: currentCode,
      telemetryLogs: logs,
      updatedAt: new Date().toISOString(),
    };

    setSyncStatus('saving');
    try {
      await set(`${STORAGE_PREFIX}${scope}:${id}`, payload);
      setLastSavedAt(payload.updatedAt);
      setSyncStatus(navigator.onLine ? 'synced' : 'saved-local');
    } catch {
      setSyncStatus('saved-local');
    }
  }, []);

  // Auto-save checkpoint every 5 seconds
  useEffect(() => {
    if (!taskId) return;
    const timer = window.setInterval(saveCheckpoint, 5000);
    return () => window.clearInterval(timer);
  }, [taskId, saveCheckpoint]);

  return {
    isOnline,
    syncStatus,
    lastSavedAt,
    restoredFromCache,
    saveNow: saveCheckpoint,
  };
}
