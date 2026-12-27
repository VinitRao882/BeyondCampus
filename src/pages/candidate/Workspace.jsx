import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Play,
  RotateCcw,
  Lightbulb,
  CheckCircle2,
  XCircle,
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
        <span key={`${lineIndex}-${idx}`} className="text-[#64748B] dark:text-[#6B6B76]">
          {part}
        </span>
      );
    }
    if (part.startsWith('"') || part.startsWith("'")) {
      return (
        <span key={`${lineIndex}-${idx}`} className="text-[#059669] dark:text-[#34D399]">
          {part}
        </span>
      );
    }
    if (part.startsWith('@')) {
      return (
        <span key={`${lineIndex}-${idx}`} className="text-[#D97706] dark:text-[#FBBF24]">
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
        <span key={`${lineIndex}-${idx}`} className="text-[#0284C7] dark:text-[#38BDF8]">
          {part}
        </span>
      );
    }
    if (/^\d+(?:\.\d+)?$/.test(part)) {
      return (
        <span key={`${lineIndex}-${idx}`} className="text-[#E11D48] dark:text-[#FB7185]">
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
      <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
        <StepRail current="workspace" />
        <div className="h-80 rounded-xl border border-[#E4E4E7] bg-white dark:border-[#222226] dark:bg-[#141417]" />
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

  const cadencePct = Math.min(100, (telemetryLogs.editsInWindow / 60) * 100);
  const maxPasteLen = telemetryLogs.pasteEvents.reduce(
    (max, ev) => Math.max(max, ev.chars),
    0
  );
  const pastePct = Math.min(100, (maxPasteLen / 120) * 100);
  const tabPct = Math.min(100, (telemetryLogs.tabSwitches / 5) * 100);
  const cadenceHistory = telemetryLogs.windowHistory.slice(-8);

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#18181B] dark:text-[#F4F4F5]">
            {task.title[lang]}
          </h1>
          <p className="mt-1 text-xs text-[#64748B] dark:text-[#8A8A93]">
            {restoredFromCache
              ? `${t.workspace.restoredNote} · `
              : ''}
            <span className="font-mono-tabular">{syncLabel}</span>
            {lastSavedAt ? ` (${formatTime(lastSavedAt)})` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-tabular inline-flex h-7 items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-2.5 text-[11px] font-medium text-[#64748B] dark:border-[#222226] dark:bg-[#141417] dark:text-[#8A8A93]">
            <Clock className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
            {task.durationMinutes} min
          </span>
          <EvidenceBadge status={trustStatus} />
        </div>
      </div>

      <StepRail current="workspace" />

      {/* Side-by-side modular layout */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Code Editor & Test Results */}
        <section className="flex flex-col gap-4 lg:col-span-8">
          <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white dark:border-[#222226] dark:bg-[#141417]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] bg-[#F6F6F7] px-4 py-2.5 dark:border-[#222226] dark:bg-[#111113]">
              <div className="flex items-center gap-2">
                <span className="font-mono-tabular text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]">
                  {t.workspace.editorTitle}
                </span>
                <span className="font-mono-tabular rounded border border-[#E4E4E7] bg-white px-1.5 py-0.5 text-[10px] text-[#64748B] dark:border-[#26262C] dark:bg-[#141417] dark:text-[#8A8A93]">
                  Python 3.11
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowHint((prev) => !prev)}
                  className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-2.5 text-[11px] font-medium text-[#64748B] transition-colors hover:text-[#18181B] dark:border-[#222226] dark:bg-[#141417] dark:text-[#8A8A93] dark:hover:text-[#F4F4F5]"
                >
                  <Lightbulb className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                  <span>{showHint ? t.workspace.hideHint : t.workspace.hintToggle}</span>
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-2.5 text-[11px] font-medium text-[#64748B] transition-colors hover:text-[#18181B] dark:border-[#222226] dark:bg-[#141417] dark:text-[#8A8A93] dark:hover:text-[#F4F4F5]"
                >
                  <RotateCcw className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                  <span>{t.workspace.resetCode}</span>
                </button>
              </div>
            </div>

            {showHint && (
              <div className="border-b border-[#D97706]/25 bg-[#D97706]/10 px-4 py-2.5 text-xs leading-relaxed text-[#92400E] dark:border-[#F59E0B]/25 dark:bg-[#F59E0B]/10 dark:text-[#FDE68A]">
                {task.solutionHint[lang]}
              </div>
            )}

            <div className="relative flex h-[420px] overflow-hidden bg-[#FAFAFB] dark:bg-[#0D0D10]">
              <div
                ref={gutterRef}
                aria-hidden="true"
                className="code-editor w-11 shrink-0 select-none overflow-hidden border-r border-[#E4E4E7] bg-[#F6F6F7] py-4 pr-2.5 text-right text-[13px] leading-6 text-[#64748B]/70 dark:border-[#222226] dark:bg-[#111113] dark:text-[#8A8A93]/60"
              >
                {codeLines.map((_, idx) => (
                  <div key={idx} className="tabular-nums">
                    {idx + 1}
                  </div>
                ))}
              </div>

              <div className="relative flex-1 overflow-hidden">
                <pre
                  ref={highlightRef}
                  aria-hidden="true"
                  className="code-editor pointer-events-none m-0 h-full w-full overflow-hidden whitespace-pre p-4 text-[13px] leading-6 text-[#18181B] dark:text-[#E4E4E7]"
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
                  className="code-editor absolute inset-0 h-full w-full resize-none overflow-auto whitespace-pre border-0 bg-transparent p-4 text-[13px] leading-6 text-transparent caret-[#18181B] selection:bg-[#059669]/20 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#059669]/40 dark:caret-[#10B981] dark:selection:bg-[#10B981]/25"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E4E7] bg-[#F6F6F7] px-4 py-2.5 dark:border-[#222226] dark:bg-[#111113]">
              <div className="font-mono-tabular flex flex-wrap items-center gap-3 text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                <span>{codeLines.length} lines</span>
                <span aria-hidden="true">·</span>
                <span>Spaces 4</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[#059669] dark:bg-[#10B981]"
                    aria-hidden="true"
                  />
                  Auto-save 5s
                </span>
              </div>

              <button
                type="button"
                onClick={handleRunAndSubmit}
                disabled={running}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#059669] px-4 text-xs font-medium text-white transition-colors hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#10B981] dark:text-[#0A0A0B] dark:hover:bg-[#34D399]"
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

          {/* Test Results Panel */}
          <div
            className={`overflow-hidden rounded-xl border bg-white dark:bg-[#141417] ${
              testReport
                ? testReport.passedCount === testReport.totalCount
                  ? 'border-[#059669]/50 dark:border-[#10B981]/50'
                  : 'border-[#D97706]/50 dark:border-[#F59E0B]/45'
                : 'border-[#E4E4E7] dark:border-[#222226]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] bg-[#F6F6F7] px-4 py-2.5 dark:border-[#222226] dark:bg-[#111113]">
              <div className="flex items-center gap-2.5">
                <h2 className="text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]">
                  {t.workspace.testResultsTitle}
                </h2>
                {testReport && (
                  <span className="font-mono-tabular text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                    {testReport.submissionId}
                  </span>
                )}
              </div>

              {testReport && (
                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono-tabular rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                      testReport.passedCount === testReport.totalCount
                        ? 'border-[#059669]/30 bg-[#059669]/10 text-[#047857] dark:border-[#10B981]/30 dark:bg-[#10B981]/10 dark:text-[#34D399]'
                        : 'border-[#D97706]/30 bg-[#D97706]/10 text-[#B45309] dark:border-[#F59E0B]/30 dark:bg-[#F59E0B]/10 dark:text-[#FBBF24]'
                    }`}
                  >
                    {testReport.passedCount}/{testReport.totalCount} {t.workspace.passed}
                  </span>
                  <EvidenceBadge status={testReport.trustSignal} />
                </div>
              )}
            </div>

            {!testReport ? (
              <div className="flex items-center gap-2.5 px-4 py-5 text-xs text-[#64748B] dark:text-[#8A8A93]">
                <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                <span>5 hidden unit tests evaluate your FastAPI endpoint on submit</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 divide-y divide-[#E4E4E7] md:grid-cols-12 md:divide-x md:divide-y-0 dark:divide-[#222226]">
                <ul className="divide-y divide-[#E4E4E7] md:col-span-5 dark:divide-[#222226]">
                  {testReport.results.map((res, idx) => {
                    const isSelected = activeTest?.id === res.id;
                    return (
                      <li key={res.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedTestId(res.id)}
                          className={`flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs transition-colors ${
                            isSelected
                              ? 'bg-[#EFEFF1] text-[#18181B] dark:bg-[#1A1A1F] dark:text-[#F4F4F5]'
                              : 'text-[#64748B] hover:bg-[#F6F6F7] dark:text-[#8A8A93] dark:hover:bg-[#1A1A1F]/60'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2 font-medium">
                            {res.passed ? (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#10B981]" strokeWidth={1.75} aria-hidden="true" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5 shrink-0 text-[#E11D48] dark:text-[#F43F5E]" strokeWidth={1.75} aria-hidden="true" />
                            )}
                            <span className="truncate">Test Case {idx + 1}</span>
                          </span>
                          <Lock className="h-3 w-3 shrink-0 opacity-50" strokeWidth={1.5} aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>

                {activeTest && (
                  <div className="flex flex-col justify-between gap-4 p-4 md:col-span-7">
                    <div>
                      <p className="text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                        Assertion
                      </p>
                      <p className="mt-1 text-[13px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
                        {activeTest.name}
                      </p>
                      <div className="mt-3 rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] p-3 dark:border-[#222226] dark:bg-[#0D0D10]">
                        <p
                          className={`code-editor text-xs leading-relaxed ${
                            activeTest.passed
                              ? 'text-[#059669] dark:text-[#34D399]'
                              : 'text-[#E11D48] dark:text-[#FDA4AF]'
                          }`}
                        >
                          {activeTest.detail}
                        </p>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <Link
                        to="/candidate/viva"
                        className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#18181B] px-4 text-xs font-medium text-white hover:bg-[#27272A] dark:bg-[#F4F4F5] dark:text-[#0A0A0B] dark:hover:bg-white"
                      >
                        <span>{t.workspace.nextViva}</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Right: Modular Proof-of-Process Telemetry Cards */}
        <aside className="flex flex-col gap-4 lg:col-span-4">
          <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 dark:border-[#222226] dark:bg-[#141417]">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-[#64748B] dark:text-[#8A8A93]">
                {t.workspace.keystrokesLabel}
              </p>
              <span className="h-1.5 w-1.5 rounded-full bg-[#059669] dark:bg-[#10B981]" aria-hidden="true" />
            </div>
            <p className="font-mono-tabular mt-2 text-[28px] font-medium leading-none text-[#18181B] dark:text-[#F4F4F5]">
              {telemetryLogs.editsInWindow}
            </p>
            <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[#EFEFF1] dark:bg-[#222226]">
              <div
                className="h-full rounded-full bg-[#059669] transition-[transform] duration-200 dark:bg-[#10B981]"
                style={{
                  width: '100%',
                  transformOrigin: 'left center',
                  transform: `scaleX(${Math.max(0.02, cadencePct / 100)})`,
                }}
              />
            </div>
            <p className="font-mono-tabular mt-2 text-[11px] text-[#64748B] dark:text-[#8A8A93]">
              {t.workspace.keystrokesTotalLabel}: {telemetryLogs.totalEdits}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 dark:border-[#222226] dark:bg-[#141417]">
              <p className="text-xs text-[#64748B] dark:text-[#8A8A93]">
                Paste bursts
              </p>
              <p className="font-mono-tabular mt-2 text-[24px] font-medium leading-none text-[#18181B] dark:text-[#F4F4F5]">
                {String(telemetryLogs.pasteEvents.length).padStart(2, '0')}
              </p>
              <div className="relative mt-3 h-1 w-full rounded-full bg-[#EFEFF1] dark:bg-[#222226]">
                <div
                  className={`h-full rounded-full transition-[transform] duration-200 ${
                    telemetryLogs.flaggedPastes > 0
                      ? 'bg-[#D97706] dark:bg-[#F59E0B]'
                      : 'bg-[#059669] dark:bg-[#10B981]'
                  }`}
                  style={{
                    width: '100%',
                    transformOrigin: 'left center',
                    transform: `scaleX(${Math.max(0, pastePct / 100)})`,
                  }}
                />
              </div>
              <p className="font-mono-tabular mt-2 text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                &gt;{pasteThreshold}c: {telemetryLogs.flaggedPastes}
              </p>
            </div>

            <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 dark:border-[#222226] dark:bg-[#141417]">
              <p className="text-xs text-[#64748B] dark:text-[#8A8A93]">
                {t.workspace.tabSwitchLabel}
              </p>
              <p className="font-mono-tabular mt-2 text-[24px] font-medium leading-none text-[#18181B] dark:text-[#F4F4F5]">
                {String(telemetryLogs.tabSwitches).padStart(2, '0')}
              </p>
              <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[#EFEFF1] dark:bg-[#222226]">
                <div
                  className="h-full rounded-full bg-[#0284C7] transition-[transform] duration-200 dark:bg-[#38BDF8]"
                  style={{
                    width: '100%',
                    transformOrigin: 'left center',
                    transform: `scaleX(${Math.max(0, tabPct / 100)})`,
                  }}
                />
              </div>
              <p className="mt-2 text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                Focus events
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 dark:border-[#222226] dark:bg-[#141417]">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]">
                Cadence history (30s)
              </h2>
              <span className="text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                Metadata only
              </span>
            </div>

            <div className="mt-3 flex h-14 items-end gap-1.5 rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] p-2 dark:border-[#222226] dark:bg-[#111113]">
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
                      className={`w-full rounded-[2px] ${
                        isCurrent
                          ? 'bg-[#059669] dark:bg-[#10B981]'
                          : value > 0
                          ? 'bg-[#18181B]/30 dark:bg-[#F4F4F5]/30'
                          : 'bg-[#E4E4E7] dark:bg-[#222226]'
                      }`}
                      style={{ height: `${hPct}%` }}
                    />
                  </div>
                );
              })}
            </div>

            <div className="mt-4 border-t border-[#E4E4E7] pt-3.5 dark:border-[#222226]">
              <h3 className="text-xs font-medium text-[#64748B] dark:text-[#8A8A93]">
                {t.workspace.recentEvents}
              </h3>

              {telemetryLogs.pasteEvents.length === 0 &&
              telemetryLogs.totalEdits === 0 ? (
                <p className="mt-2 text-xs text-[#64748B] dark:text-[#8A8A93]">
                  {t.workspace.noEvents}
                </p>
              ) : (
                <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto">
                  {telemetryLogs.pasteEvents.map((ev) => (
                    <li
                      key={ev.id}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-xs ${
                        ev.flagged
                          ? 'border-[#D97706]/30 bg-[#D97706]/10 text-[#B45309] dark:border-[#F59E0B]/30 dark:bg-[#F59E0B]/10 dark:text-[#FBBF24]'
                          : 'border-[#E4E4E7] bg-[#F6F6F7] text-[#18181B] dark:border-[#222226] dark:bg-[#111113] dark:text-[#F4F4F5]'
                      }`}
                    >
                      <span className="font-mono-tabular">Paste {ev.chars}c</span>
                      <span className="font-mono-tabular text-[11px] opacity-75">
                        {formatTime(ev.timestamp)}
                      </span>
                    </li>
                  ))}
                  {telemetryLogs.totalEdits > 0 && (
                    <li className="flex items-center justify-between gap-2 rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] px-3 py-1.5 text-xs text-[#18181B] dark:border-[#222226] dark:bg-[#111113] dark:text-[#F4F4F5]">
                      <span>Active edits ({telemetryLogs.totalEdits})</span>
                      <span className="font-mono-tabular text-[11px] text-[#059669] dark:text-[#10B981]">
                        Live
                      </span>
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
