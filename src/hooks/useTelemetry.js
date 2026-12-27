import { useState, useEffect, useCallback, useRef } from 'react';
import { ENV } from '../services/env.js';

const PASTE_FLAG_THRESHOLD = ENV.pasteFlagThreshold;
const INTERVAL_MS = 30000; // 30-second keystroke cadence window

/**
 * Lightweight proof-of-process telemetry hook.
 * Captures METADATA ONLY (no raw clipboard text, no webcam).
 *  - Paste bursts (char count + timestamp; flagged if length > 40 chars)
 *  - Keystroke/edit count per 30-second interval
 *  - Tab-switch count via document.visibilitychange
 */
export function useTelemetry() {
  const [totalEdits, setTotalEdits] = useState(0);
  const [editsInWindow, setEditsInWindow] = useState(0);
  const [windowHistory, setWindowHistory] = useState([]);
  const [pasteEvents, setPasteEvents] = useState([]);
  const [tabSwitches, setTabSwitches] = useState(0);

  const editsWindowRef = useRef(0);

  // Rotate the 30-second edit cadence bucket
  useEffect(() => {
    const id = window.setInterval(() => {
      const count = editsWindowRef.current;
      editsWindowRef.current = 0;
      setEditsInWindow(0);
      setWindowHistory((prev) => [
        ...prev.slice(-11),
        { count, endedAt: new Date().toISOString() },
      ]);
    }, INTERVAL_MS);
    return () => window.clearInterval(id);
  }, []);

  // Track tab switches using Page Visibility API
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setTabSwitches((prev) => prev + 1);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const recordEdit = useCallback(() => {
    editsWindowRef.current += 1;
    setEditsInWindow(editsWindowRef.current);
    setTotalEdits((prev) => prev + 1);
  }, []);

  const recordPaste = useCallback((pastedLength) => {
    const length = Number(pastedLength) || 0;
    if (length <= 0) return;
    const entry = {
      id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      chars: length,
      timestamp: new Date().toISOString(),
      flagged: length > PASTE_FLAG_THRESHOLD,
    };
    setPasteEvents((prev) => [entry, ...prev].slice(0, 20));
  }, []);

  const hydrate = useCallback((savedLogs) => {
    if (!savedLogs) return;
    if (typeof savedLogs.totalEdits === 'number') {
      setTotalEdits(savedLogs.totalEdits);
    }
    if (typeof savedLogs.tabSwitches === 'number') {
      setTabSwitches(savedLogs.tabSwitches);
    }
    if (Array.isArray(savedLogs.pasteEvents)) {
      setPasteEvents(savedLogs.pasteEvents);
    }
    if (Array.isArray(savedLogs.windowHistory)) {
      setWindowHistory(savedLogs.windowHistory);
    }
  }, []);

  const resetTelemetry = useCallback(() => {
    editsWindowRef.current = 0;
    setTotalEdits(0);
    setEditsInWindow(0);
    setWindowHistory([]);
    setPasteEvents([]);
    setTabSwitches(0);
  }, []);

  const flaggedPastes = pasteEvents.filter((e) => e.flagged).length;

  const telemetryLogs = {
    totalEdits,
    editsInWindow,
    windowHistory,
    pasteEvents,
    flaggedPastes,
    tabSwitches,
  };

  return {
    telemetryLogs,
    recordEdit,
    recordPaste,
    hydrate,
    resetTelemetry,
    pasteThreshold: PASTE_FLAG_THRESHOLD,
  };
}
