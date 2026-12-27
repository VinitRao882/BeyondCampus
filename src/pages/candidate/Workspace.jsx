import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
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
  Clock,
  Lock,
} from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import { useTelemetry } from '../../hooks/useTelemetry';
import { useOfflineSync } from '../../hooks/useOfflineSync';
import { fetchTaskBrief, runHiddenTests } from '../../services/api';
import EvidenceBadge from '../../components/EvidenceBadge';
import StepRail from '../../components/StepRail';

const PY_TOKEN_RE =
  /(#.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|@\w+(?:\.\w+)*|\b(?:from|import|def|return|if|elif|else|for|in|not|and|or|raise|try|except|None|True|False)\b|\b\d+(?:\.\d+)?\b)/;

function renderHighlightedLine(line, lineIndex) {
  if (!line) return '\n';
  const parts = line.split(PY_TOKEN_RE);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('#')) {
      return (
        <span
          key={`${lineIndex}-${idx}`}
          className="text-slate-500 dark:text-[#6E7F94]"
        >
          {part}
        </span>
      );
    }
    if (part.startsWith('"') || part.startsWith("'")) {
      return (
        <span
          key={`${lineIndex}-${idx}`}
          className="text-emerald-700 dark:text-[#6EE7B7]"
        >
          {part}
        </span>
      );
    }
    if (part.startsWith('@')) {
      return (
        <span
          key={`${lineIndex}-${idx}`}
          className="text-amber-700 dark:text-[#FCD34D]"
        >
          {part}
        </span>
      );
    }
    if (
      /^(?:from|import|def|return|if|elif|else|for|in|not|and|or|raise|try|except|None|True|False)$/.test(
        part
      )
    ) {
      return (
        <span
          key={`${lineIndex}-${idx}`}
          className="text-sky-700 dark:text-[#7DD3FC]"
        >
          {part}
        </span>
      );
    }
    if (/^\d+(?:\.\d+)?$/.test(part)) {
      return (
        <span
          key={`${lineIndex}-${idx}`}
          className="text-rose-700 dark:text-[#FDA4AF]"
        >
          {part}
        </span>
      );
    }
    return <span key={`${lineIndex}-${idx}`}>{part}</span>;
  });
}

export default function Workspace() {
  const { lang, t } = useI18n();
  const [task, setTask] = useState(null);
  const [code, setCode] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [running, setRunning] = useState(false);
  const [testReport, setTestReport] = useState(null);
  const [selectedTestId, setSelectedTestId] = useState(null);
  const highlightRef = useRef(null);
  const gutterRef = useRef(null);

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

  const codeLines = useMemo(() => code.split('\n'), [code]);

  const handleEditorScroll = (e) => {
    const { scrollTop, scrollLeft } = e.target;
    if (highlightRef.current) {
      highlightRef.current.scrollTop = scrollTop;
      highlightRef.current.scrollLeft = scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = scrollTop;
    }
  };

  const handleCodeChange = (e) => {
    setCode(e.target.value);
    recordEdit();
  };

  const handlePaste = (e) => {
    const pastedText = e.clipboardData?.getData('text') || '';
    if (pastedText.length > 0) {
      recordPaste(pastedText.length);
    }
  };

  const handleReset = () => {
    if (!task) return;
    setCode(task.starterCode);
    setTestReport(null);
    setSelectedTestId(null);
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
      setSelectedTestId(report.results?.[0]?.id ?? null);
    } finally {
      setRunning(false);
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
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
        <StepRail current="workspace" />
        <div className="h-80 rounded-2xl border border-slate-900/[0.08] bg-white dark:border-white/[0.09] dark:bg-[#111926]" />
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
  const activeTest =
    testReport?.results?.find((r) => r.id === selectedTestId) ||
    testReport?.results?.[0] ||
    null;

  // Derived normalized bars for live telemetry panel
  const cadencePct = Math.min(100, (telemetryLogs.editsInWindow / 60) * 100);
  const maxPasteLen = telemetryLogs.pasteEvents.reduce(
    (max, ev) => Math.max(max, ev.chars),
    0
  );
  const pastePct = Math.min(100, (maxPasteLen / 120) * 100);
  const tabPct = Math.min(100, (telemetryLogs.tabSwitches / 5) * 100);
  const cadenceHistory = telemetryLogs.windowHistory.slice(-8);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Bar */}
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <Link
            to="/candidate/task"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-[#A3B1C2] dark:hover:text-[#EEF2F6]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>{t.workspace.backBrief}</span>
          </Link>
          <h1 className="mt-1 text-xl font-medium tracking-[-0.015em] text-slate-900 sm:text-2xl dark:text-[#EEF2F6]">
            {task.title[lang]}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-tabular inline-flex h-8 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 text-xs font-medium text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/12 dark:text-emerald-300">
            <Clock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>{task.durationMinutes} min</span>
          </span>

          <span
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium ${
              isOnline
                ? 'border-slate-900/[0.08] bg-white text-slate-700 dark:border-white/[0.1] dark:bg-[#111926] dark:text-[#A3B1C2]'
                : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/12 dark:text-amber-200'
            }`}
          >
            {isOnline ? (
              <Cloud className="h-3.5 w-3.5 text-[#059669] dark:text-[#34D399]" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <CloudOff className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" strokeWidth={1.5} aria-hidden="true" />
            )}
            <span>{syncLabel}</span>
            {lastSavedAt && (
              <span className="font-mono-tabular text-[11px] opacity-75">
                {formatTime(lastSavedAt)}
              </span>
            )}
          </span>

          <EvidenceBadge status={trustStatus} />
        </div>
      </div>

      <StepRail current="workspace" />

      {restoredFromCache && (
        <p className="mb-4 text-xs font-medium text-[#065F46] dark:text-emerald-300">
          {t.workspace.restoredNote}
        </p>
      )}

      {/* Split-Pane IDE + Process Telemetry */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Code Editor & Test Results (inspired by dark IDE reference) */}
        <section className="flex flex-col gap-5 lg:col-span-8">
          <div className="overflow-hidden rounded-2xl border border-slate-900/[0.1] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/[0.1] dark:bg-[#0D131C] dark:shadow-none">
            {/* Editor Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/[0.08] bg-slate-50 px-4 py-2.5 dark:border-white/[0.08] dark:bg-[#111926]">
              <div className="flex items-center gap-2.5">
                <span className="font-mono-tabular text-xs font-medium text-slate-900 dark:text-[#EEF2F6]">
                  {t.workspace.editorTitle}
                </span>
                <span className="rounded-md border border-slate-900/[0.08] bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-white/10 dark:bg-[#192334] dark:text-[#A3B1C2]">
                  Python 3.11
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowHint((prev) => !prev)}
                  className="inline-flex h-7 items-center gap-1.5 rounded-md border border-slate-900/[0.1] bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#064E3B]/30 hover:text-[#064E3B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B]/35 dark:border-white/10 dark:bg-[#192334] dark:text-[#A3B1C2] dark:hover:border-emerald-400/40 dark:hover:text-emerald-300"
                >
                  <Lightbulb className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    {showHint ? t.workspace.hideHint : t.workspace.hintToggle}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex h-7 items-center gap-1.5 rounded-md border border-slate-900/[0.1] bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B]/35 dark:border-white/10 dark:bg-[#192334] dark:text-[#A3B1C2] dark:hover:bg-[#223047] dark:hover:text-[#EEF2F6]"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>{t.workspace.resetCode}</span>
                </button>
              </div>
            </div>

            {showHint && (
              <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-100">
                {task.solutionHint[lang]}
              </div>
            )}

            {/* Line-Numbered Highlighted Editor */}
            <div className="relative flex h-[430px] overflow-hidden bg-[#F8FAFC] dark:bg-[#0B1017]">
              {/* Gutter */}
              <div
                ref={gutterRef}
                aria-hidden="true"
                className="code-editor w-12 shrink-0 select-none overflow-hidden border-r border-slate-200 bg-slate-100/80 py-4 pr-3 text-right text-[13px] leading-6 text-slate-400 dark:border-white/[0.07] dark:bg-[#0E1520] dark:text-[#64748B]"
              >
                {codeLines.map((_, idx) => (
                  <div key={idx} className="tabular-nums">
                    {idx + 1}
                  </div>
                ))}
              </div>

              {/* Layered Syntax Display + Transparent Editable Textarea */}
              <div className="relative flex-1 overflow-hidden">
                <pre
                  ref={highlightRef}
                  aria-hidden="true"
                  className="code-editor pointer-events-none m-0 h-full w-full overflow-hidden whitespace-pre p-4 text-[13px] leading-6 text-slate-900 dark:text-[#E2E8F0]"
                >
                  {codeLines.map((line, idx) => (
                    <div key={idx}>
                      {renderHighlightedLine(line, idx)}
                      {line.length === 0 ? ' ' : null}
                    </div>
                  ))}
                </pre>

                <label htmlFor="bc-code-editor" className="sr-only">
                  Python FastAPI code editor
                </label>
                <textarea
                  id="bc-code-editor"
                  value={code}
                  onChange={handleCodeChange}
                  onPaste={handlePaste}
                  onScroll={handleEditorScroll}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  wrap="off"
                  className="code-editor absolute inset-0 h-full w-full resize-none overflow-auto whitespace-pre border-0 bg-transparent p-4 text-[13px] leading-6 text-transparent caret-slate-900 selection:bg-emerald-500/25 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#059669]/50 dark:caret-emerald-300 dark:selection:bg-emerald-500/30"
                />
              </div>
            </div>

            {/* Editor Status Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-900/[0.08] bg-slate-50 px-4 py-2.5 dark:border-white/[0.08] dark:bg-[#111926]">
              <div className="font-mono-tabular flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-[#8896AA]">
                <span>{codeLines.length} lines</span>
                <span aria-hidden="true">·</span>
                <span>Spaces: 4</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[#059669] dark:bg-[#34D399]"
                    aria-hidden="true"
                  />
                  Auto-save 5s
                </span>
              </div>

              <button
                type="button"
                onClick={handleRunAndSubmit}
                disabled={running}
                className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-[#064E3B] px-4 text-xs font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#052E16] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B]/40 dark:bg-[#10B981] dark:text-[#042F2E] dark:hover:bg-[#34D399]"
              >
                {running ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>{t.workspace.running}</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>{t.workspace.runSubmit}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Test Results Panel (styled after Image 2 split pane) */}
          <div
            className={`overflow-hidden rounded-2xl border bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:bg-[#111926] dark:shadow-none ${
              testReport
                ? testReport.passedCount === testReport.totalCount
                  ? 'border-emerald-500/50 dark:border-emerald-500/45'
                  : 'border-amber-400/60 dark:border-amber-500/40'
                : 'border-slate-900/[0.08] dark:border-white/[0.09]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-900/[0.07] bg-slate-50 px-5 py-3 dark:border-white/[0.08] dark:bg-[#0E1520]">
              <div>
                <h2 className="text-sm font-medium text-slate-900 dark:text-[#EEF2F6]">
                  {t.workspace.testResultsTitle}
                </h2>
                {testReport && (
                  <p className="font-mono-tabular mt-0.5 text-[11px] text-slate-500 dark:text-[#8896AA]">
                    {testReport.submissionId} · {formatTime(testReport.submittedAt)}
                  </p>
                )}
              </div>

              {testReport && (
                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono-tabular rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                      testReport.passedCount === testReport.totalCount
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/12 dark:text-emerald-300'
                        : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/12 dark:text-amber-200'
                    }`}
                  >
                    {testReport.passedCount} / {testReport.totalCount} {t.workspace.passed}
                  </span>
                  <EvidenceBadge status={testReport.trustSignal} />
                </div>
              )}
            </div>

            {!testReport ? (
              <div className="flex items-center justify-between gap-4 px-5 py-6 text-sm text-slate-600 dark:text-[#A3B1C2]">
                <div className="flex items-center gap-3">
                  <Lock className="h-4 w-4 shrink-0 text-slate-400 dark:text-[#8896AA]" strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    5 hidden unit tests are ready to evaluate your endpoint against edge cases.
                  </span>
                </div>
              </div>
            ) : (
              <div>
                <div className="grid grid-cols-1 divide-y divide-slate-900/[0.07] md:grid-cols-12 md:divide-x md:divide-y-0 dark:divide-white/[0.08]">
                  {/* Left Test Case Selector */}
                  <ul className="divide-y divide-slate-900/[0.05] md:col-span-5 dark:divide-white/[0.06]">
                    {testReport.results.map((res, idx) => {
                      const isSelected = activeTest?.id === res.id;
                      return (
                        <li key={res.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedTestId(res.id)}
                            className={`flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs transition-colors ${
                              isSelected
                                ? 'bg-slate-100 text-slate-900 dark:bg-[#192334] dark:text-[#EEF2F6]'
                                : 'text-slate-600 hover:bg-slate-50 dark:text-[#A3B1C2] dark:hover:bg-white/[0.03]'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2 font-medium">
                              {res.passed ? (
                                <CheckCircle2
                                  className="h-4 w-4 shrink-0 text-[#059669] dark:text-[#34D399]"
                                  strokeWidth={1.6}
                                  aria-hidden="true"
                                />
                              ) : (
                                <XCircle
                                  className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                                  strokeWidth={1.6}
                                  aria-hidden="true"
                                />
                              )}
                              <span className="truncate">Test Case {idx + 1}</span>
                            </span>
                            <Lock
                              className="h-3 w-3 shrink-0 text-slate-400 dark:text-[#64748B]"
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          </button>
                        </li>
                      );
                    })}
                  </ul>

                  {/* Right Test Output Detail */}
                  {activeTest && (
                    <div className="flex flex-col justify-between gap-4 p-5 md:col-span-7">
                      <div>
                        <p className="text-xs text-slate-500 dark:text-[#8896AA]">
                          Evaluation assertion
                        </p>
                        <p className="mt-1 text-sm font-medium text-slate-900 dark:text-[#EEF2F6]">
                          {activeTest.name}
                        </p>
                        <div className="mt-4 rounded-xl border border-slate-900/[0.07] bg-slate-50 p-3.5 dark:border-white/[0.07] dark:bg-[#0B1017]">
                          <p className="text-[11px] text-slate-500 dark:text-[#8896AA]">
                            Runner output
                          </p>
                          <p
                            className={`code-editor mt-1.5 text-xs leading-relaxed ${
                              activeTest.passed
                                ? 'text-emerald-800 dark:text-emerald-300'
                                : 'text-amber-900 dark:text-amber-200'
                            }`}
                          >
                            {activeTest.detail}
                          </p>
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <Link
                          to="/candidate/viva"
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-medium text-white transition-colors hover:bg-slate-800 dark:bg-[#EEF2F6] dark:text-[#0B111A] dark:hover:bg-white"
                        >
                          <span>{t.workspace.nextViva}</span>
                          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right: Process Telemetry Panel */}
        <aside className="lg:col-span-4">
          <div className="sticky top-20 space-y-4">
            <div className="rounded-2xl border border-slate-900/[0.08] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/[0.09] dark:bg-[#111926] dark:shadow-none">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-[15px] font-medium text-slate-900 dark:text-[#EEF2F6]">
                  <Activity
                    className="h-4 w-4 text-[#059669] dark:text-[#34D399]"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span>{t.workspace.telemetryTitle}</span>
                </h2>
                <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-[#8896AA]">
                  Live
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-[#8896AA]">
                {t.workspace.telemetryNote}
              </p>

              {/* Telemetry Gauge Bars */}
              <div className="mt-5 space-y-4">
                {/* Keystroke Cadence */}
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-[#A3B1C2]">
                      <Keyboard className="h-3.5 w-3.5 text-slate-500 dark:text-[#8896AA]" strokeWidth={1.5} aria-hidden="true" />
                      {t.workspace.keystrokesLabel}
                    </span>
                    <span className="font-mono-tabular font-medium text-slate-900 dark:text-[#EEF2F6]">
                      {telemetryLogs.editsInWindow}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-[#059669] transition-[transform] duration-300 dark:bg-[#10B981]"
                      style={{
                        width: '100%',
                        transformOrigin: 'left center',
                        transform: `scaleX(${Math.max(0.02, cadencePct / 100)})`,
                      }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-[#8896AA]">
                    {t.workspace.keystrokesTotalLabel}:{' '}
                    <span className="font-mono-tabular">{telemetryLogs.totalEdits}</span>
                  </p>
                </div>

                {/* Paste Burst Indicator */}
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-[#A3B1C2]">
                      <ClipboardPaste className="h-3.5 w-3.5 text-slate-500 dark:text-[#8896AA]" strokeWidth={1.5} aria-hidden="true" />
                      {t.workspace.pasteLabel}
                    </span>
                    <span
                      className={`font-mono-tabular font-medium ${
                        telemetryLogs.flaggedPastes > 0
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-slate-900 dark:text-[#EEF2F6]'
                      }`}
                    >
                      {telemetryLogs.pasteEvents.length}
                    </span>
                  </div>
                  <div className="relative mt-2 h-2 w-full rounded-full bg-slate-100 dark:bg-white/10">
                    <div
                      className={`h-full rounded-full transition-[transform] duration-300 ${
                        telemetryLogs.flaggedPastes > 0
                          ? 'bg-amber-500 dark:bg-amber-400'
                          : 'bg-[#059669] dark:bg-[#10B981]'
                      }`}
                      style={{
                        width: '100%',
                        transformOrigin: 'left center',
                        transform: `scaleX(${Math.max(0, pastePct / 100)})`,
                      }}
                    />
                    <span
                      aria-hidden="true"
                      title={`Threshold: ${pasteThreshold} chars`}
                      className="absolute -top-0.5 left-1/3 h-3 w-[1.5px] bg-slate-500 dark:bg-slate-300"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-[#8896AA]">
                    Threshold &gt;{pasteThreshold} chars · Flagged:{' '}
                    <span className="font-mono-tabular font-medium text-slate-800 dark:text-[#EEF2F6]">
                      {telemetryLogs.flaggedPastes}
                    </span>
                  </p>
                </div>

                {/* Tab Focus Switches */}
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-[#A3B1C2]">
                      <AppWindow className="h-3.5 w-3.5 text-slate-500 dark:text-[#8896AA]" strokeWidth={1.5} aria-hidden="true" />
                      {t.workspace.tabSwitchLabel}
                    </span>
                    <span className="font-mono-tabular font-medium text-slate-900 dark:text-[#EEF2F6]">
                      {telemetryLogs.tabSwitches}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-sky-600 transition-[transform] duration-300 dark:bg-sky-400"
                      style={{
                        width: '100%',
                        transformOrigin: 'left center',
                        transform: `scaleX(${Math.max(0, tabPct / 100)})`,
                      }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-[#8896AA]">
                    Tracked via visibilitychange
                  </p>
                </div>
              </div>

              {/* Mini 30s Cadence Bars */}
              <div className="mt-5 border-t border-slate-900/[0.07] pt-4 dark:border-white/[0.07]">
                <p className="text-xs font-medium text-slate-600 dark:text-[#A3B1C2]">
                  Edit cadence buckets (30s)
                </p>
                <div className="mt-2.5 flex h-12 items-end gap-1.5 rounded-xl border border-slate-900/[0.06] bg-slate-50 p-2 dark:border-white/[0.06] dark:bg-[#0E1520]">
                  {Array.from({ length: 8 }).map((_, idx) => {
                    const slot = cadenceHistory[idx];
                    const isCurrent = idx === 7;
                    const value = isCurrent
                      ? telemetryLogs.editsInWindow
                      : slot?.count ?? 0;
                    const hPct = Math.max(12, Math.min(100, (value / 40) * 100));
                    return (
                      <div
                        key={idx}
                        className="flex h-full flex-1 items-end"
                        title={`${value} edits`}
                      >
                        <div
                          className={`w-full rounded-sm transition-[transform] duration-300 ${
                            isCurrent
                              ? 'bg-[#059669] dark:bg-[#10B981]'
                              : value > 0
                              ? 'bg-emerald-600/45 dark:bg-emerald-500/40'
                              : 'bg-slate-200 dark:bg-white/10'
                          }`}
                          style={{ height: `${hPct}%` }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Recent Events Feed */}
              <div className="mt-5 border-t border-slate-900/[0.07] pt-4 dark:border-white/[0.07]">
                <h3 className="text-xs font-medium text-slate-600 dark:text-[#A3B1C2]">
                  {t.workspace.recentEvents}
                </h3>

                {telemetryLogs.pasteEvents.length === 0 &&
                telemetryLogs.totalEdits === 0 ? (
                  <p className="mt-2 rounded-xl border border-dashed border-slate-300 p-3 text-xs text-slate-500 dark:border-white/15 dark:text-[#8896AA]">
                    {t.workspace.noEvents}
                  </p>
                ) : (
                  <ul className="mt-2 max-h-48 space-y-2 overflow-y-auto pr-1">
                    {telemetryLogs.pasteEvents.map((ev) => (
                      <li
                        key={ev.id}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                          ev.flagged
                            ? 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/12 dark:text-amber-200'
                            : 'border-slate-900/[0.07] bg-slate-50 text-slate-700 dark:border-white/[0.07] dark:bg-[#0E1520] dark:text-[#A3B1C2]'
                        }`}
                      >
                        <span className="font-medium">
                          Paste: {ev.chars} chars
                          {ev.flagged ? ' (flagged)' : ''}
                        </span>
                        <span className="font-mono-tabular text-[11px] opacity-75">
                          {formatTime(ev.timestamp)}
                        </span>
                      </li>
                    ))}
                    {telemetryLogs.totalEdits > 0 && (
                      <li className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200">
                        <span className="font-medium">
                          Active edits ({telemetryLogs.totalEdits})
                        </span>
                        <span className="font-mono-tabular text-[11px] opacity-80">
                          Live
                        </span>
                      </li>
                    )}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
