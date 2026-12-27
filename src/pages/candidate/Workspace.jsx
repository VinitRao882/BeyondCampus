import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Play,
  RotateCcw,
  Lightbulb,
  Activity,
  Keyboard,
  ClipboardPaste,
  AppWindow,
  CheckCircle2,
  XCircle,
  Cloud,
  CloudOff,
  Loader2,
} from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import { useTelemetry } from '../../hooks/useTelemetry';
import { useOfflineSync } from '../../hooks/useOfflineSync';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import { fetchTaskBrief, runHiddenTests } from '../../services/api';
import EvidenceBadge from '../../components/EvidenceBadge';

export default function Workspace() {
  const { lang, t } = useI18n();
  const { recordTestSubmission } = useBeyondCampus();
  const [task, setTask] = useState(null);
  const [code, setCode] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [running, setRunning] = useState(false);
  const [testReport, setTestReport] = useState(null);

  const {
    telemetryLogs,
    recordEdit,
    recordPaste,
    hydrate,
    resetTelemetry,
    pasteThreshold,
  } = useTelemetry();

  const handleRestore = useCallback(
    (saved) => {
      if (typeof saved.code === 'string' && saved.code.length > 0) {
        setCode(saved.code);
      }
      if (saved.telemetryLogs) {
        hydrate(saved.telemetryLogs);
      }
    },
    [hydrate]
  );

  const { isOnline, syncStatus, lastSavedAt, restoredFromCache, saveNow } =
    useOfflineSync({
      taskId: task?.id,
      code,
      telemetryLogs,
      onRestore: handleRestore,
    });

  useEffect(() => {
    let active = true;
    fetchTaskBrief('task-fastapi-001').then((data) => {
      if (!active) return;
      setTask(data);
      setCode((current) => (current ? current : data.starterCode));
    });
    return () => {
      active = false;
    };
  }, []);

  const handleCodeChange = (e) => {
    setCode(e.target.value);
    recordEdit();
  };

  const handlePaste = (e) => {
    // Metadata only: measure pasted character length without storing raw text
    const pastedText = e.clipboardData?.getData('text') || '';
    if (pastedText.length > 0) {
      recordPaste(pastedText.length);
    }
  };

  const handleReset = () => {
    if (!task) return;
    setCode(task.starterCode);
    setTestReport(null);
    resetTelemetry();
  };

  const handleRunAndSubmit = async () => {
    if (!task || running) return;
    setRunning(true);
    try {
      await saveNow();
      const report = await runHiddenTests({
        taskId: task.id,
        code,
        telemetryLogs,
      });
      setTestReport(report);
      recordTestSubmission(report, telemetryLogs);
    } finally {
      setRunning(false);
    }
  };

  const handleEditorKeyDown = (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.target;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const updated = `${code.slice(0, start)}    ${code.slice(end)}`;
      setCode(updated);
      recordEdit();
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      });
    }
  };

  const formatTime = (iso) => {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return '';
    }
  };

  if (!task) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  const syncLabel =
    syncStatus === 'saving'
      ? t.status.saving
      : isOnline
      ? t.status.online
      : t.status.savedLocal;

  const trustStatus = telemetryLogs.flaggedPastes > 0 ? 'flagged' : 'verified';

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Toolbar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <Link
            to="/candidate/task"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.workspace.backBrief}</span>
          </Link>
          <h1 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
            {task.title[lang]}
          </h1>
        </div>

        {/* Offline / Sync Status Pill */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              isOnline
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-300 bg-amber-50 text-amber-900'
            }`}
          >
            {isOnline ? (
              <Cloud className="h-3.5 w-3.5" />
            ) : (
              <CloudOff className="h-3.5 w-3.5" />
            )}
            <span>{syncLabel}</span>
            {lastSavedAt && (
              <span className="font-normal opacity-75">
                · {formatTime(lastSavedAt)}
              </span>
            )}
          </span>
          <EvidenceBadge status={trustStatus} />
        </div>
      </div>

      {restoredFromCache && (
        <p className="mt-3 text-xs font-medium text-emerald-800">
          ✓ {t.workspace.restoredNote}
        </p>
      )}

      {/* Main Split Layout: Lightweight Code Editor + Telemetry Sidebar */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Code Editor Column */}
        <section className="flex flex-col lg:col-span-8">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
              <span className="text-xs font-semibold text-slate-800">
                {t.workspace.editorTitle}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowHint((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:text-emerald-900"
                >
                  <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
                  <span>
                    {showHint ? t.workspace.hideHint : t.workspace.hintToggle}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{t.workspace.resetCode}</span>
                </button>
              </div>
            </div>

            {showHint && (
              <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs leading-relaxed text-amber-950">
                {task.solutionHint[lang]}
              </div>
            )}

            <label htmlFor="bc-code-editor" className="sr-only">
              Python FastAPI code editor
            </label>
            <textarea
              id="bc-code-editor"
              value={code}
              onChange={handleCodeChange}
              onKeyDown={handleEditorKeyDown}
              onPaste={handlePaste}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              rows={20}
              className="code-editor block w-full resize-y border-0 bg-slate-950 p-4 text-sm leading-6 text-slate-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#059669]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3">
              <span className="text-xs text-slate-500">
                {code.split('\n').length} lines · Auto-saves every 5s
              </span>
              <button
                type="button"
                onClick={handleRunAndSubmit}
                disabled={running}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#065f46] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#059669] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {running ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{t.workspace.running}</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    <span>{t.workspace.runSubmit}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Simulated Judge0 Test Results */}
          {testReport && (
            <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {t.workspace.testResultsTitle}
                  </h2>
                  <p className="text-xs text-slate-500">
                    ID: {testReport.submissionId} ·{' '}
                    {formatTime(testReport.submittedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-sm font-bold ${
                      testReport.passedCount === testReport.totalCount
                        ? 'bg-emerald-50 text-[#065f46] ring-1 ring-emerald-200'
                        : 'bg-amber-50 text-amber-900 ring-1 ring-amber-200'
                    }`}
                  >
                    {testReport.passedCount}/{testReport.totalCount}{' '}
                    {t.workspace.passed}
                  </span>
                  <EvidenceBadge status={testReport.trustSignal} />
                </div>
              </div>

              <ul className="mt-4 space-y-2">
                {testReport.results.map((res) => (
                  <li
                    key={res.id}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-sm ${
                      res.passed
                        ? 'border-emerald-200 bg-emerald-50/50 text-emerald-950'
                        : 'border-slate-200 bg-slate-50 text-slate-800'
                    }`}
                  >
                    {res.passed ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    )}
                    <div>
                      <p className="font-semibold">{res.name}</p>
                      <p className="mt-0.5 text-xs opacity-80">{res.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex justify-end">
                <Link
                  to="/candidate/viva"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
                >
                  <span>{t.workspace.nextViva}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          )}
        </section>

        {/* Process Telemetry Sidebar */}
        <aside className="lg:col-span-4">
          <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Activity className="h-4 w-4 text-[#059669]" />
                <span>{t.workspace.telemetryTitle}</span>
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              {t.workspace.telemetryNote}
            </p>

            {/* Metric Cards */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <Keyboard className="h-3.5 w-3.5 text-[#059669]" />
                  <span>{t.workspace.keystrokesLabel}</span>
                </div>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {telemetryLogs.editsInWindow}
                </p>
                <p className="text-[11px] text-slate-500">
                  {t.workspace.keystrokesTotalLabel}: {telemetryLogs.totalEdits}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <AppWindow className="h-3.5 w-3.5 text-[#059669]" />
                  <span>{t.workspace.tabSwitchLabel}</span>
                </div>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {telemetryLogs.tabSwitches}
                </p>
                <p className="text-[11px] text-slate-500">visibilitychange</p>
              </div>
            </div>

            {/* Paste Burst Summary */}
            <div
              className={`mt-3 rounded-xl border p-3 ${
                telemetryLogs.flaggedPastes > 0
                  ? 'border-amber-300 bg-amber-50'
                  : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <ClipboardPaste className="h-3.5 w-3.5 text-[#059669]" />
                  {t.workspace.pasteLabel}
                </span>
                <span className="text-sm font-bold text-slate-900">
                  {telemetryLogs.pasteEvents.length}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600">
                Threshold: &gt;{pasteThreshold} chars · Flagged:{' '}
                <strong>{telemetryLogs.flaggedPastes}</strong>
              </p>
            </div>

            {/* Recent Events Feed */}
            <div className="mt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {t.workspace.recentEvents}
              </h3>

              {telemetryLogs.pasteEvents.length === 0 &&
              telemetryLogs.totalEdits === 0 ? (
                <p className="mt-2 rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-500">
                  {t.workspace.noEvents}
                </p>
              ) : (
                <ul className="mt-2 max-h-56 space-y-2 overflow-y-auto pr-1">
                  {telemetryLogs.pasteEvents.map((ev) => (
                    <li
                      key={ev.id}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                        ev.flagged
                          ? 'border-amber-300 bg-amber-50 text-amber-950'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      <span className="font-medium">
                        Paste: {ev.chars} chars
                        {ev.flagged ? ' (flagged)' : ''}
                      </span>
                      <span className="text-[11px] opacity-70">
                        {formatTime(ev.timestamp)}
                      </span>
                    </li>
                  ))}
                  {telemetryLogs.totalEdits > 0 && (
                    <li className="flex items-center justify-between gap-2 rounded-lg border border-emerald-100 bg-emerald-50/50 px-3 py-2 text-xs text-emerald-900">
                      <span className="font-medium">
                        Active edit cadence ({telemetryLogs.totalEdits} total)
                      </span>
                      <span className="text-[11px] opacity-70">Live</span>
                    </li>
                  )}
                </ul>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
