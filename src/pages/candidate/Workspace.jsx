import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Play, RotateCcw, Lightbulb, CheckCircle2, XCircle, Loader2, Clock, Lock, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { isApplicationRequired, applicationRequiredMessage } from '../../services/jobPipeline';
import { accountKey, evaluateThenApply } from '../../services/workflowRules';
import { useI18n } from '../../hooks/useI18n';
import { useTelemetry } from '../../hooks/useTelemetry';
import { useOfflineSync } from '../../hooks/useOfflineSync';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import { fetchTaskBrief, fetchTaskTwist, runHiddenTests, runLiveTwist, fetchBackendHealth, USE_MOCK_API } from '../../services/api';
import EvidenceBadge from '../../components/EvidenceBadge';
import StepRail from '../../components/StepRail';
import { WorkspaceSkeleton } from '../../components/Skeleton';

const PY_TOKEN_RE =
  /(#.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|@\w+(?:\.\w+)*|\b(?:from|import|def|return|if|elif|else|for|in|not|and|or|raise|try|except|None|True|False)\b|\b(?:FastAPI|HTTPException|len|sum|round|str|int|float|dict|list)\b|\b[a-zA-Z_]\w*(?=\()|\b\d+(?:\.\d+)?\b)/;

function renderHighlightedLine(line, lineIndex) {
  if (!line) return '\n';
  const parts = line.split(PY_TOKEN_RE);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('#')) {
      return (
        <span key={`${lineIndex}-${idx}`} className="italic text-[#008000] dark:text-[#6a9955]">
          {part}
        </span>
      );
    }
    if (part.startsWith('"') || part.startsWith("'")) {
      return (
        <span key={`${lineIndex}-${idx}`} className="text-[#a31515] dark:text-[#ce9178]">
          {part}
        </span>
      );
    }
    if (part.startsWith('@')) {
      return (
        <span key={`${lineIndex}-${idx}`} className="text-[#795e26] dark:text-[#dcdcaa]">
          {part}
        </span>
      );
    }
    if (/^(?:from|import|def|return|if|elif|else|for|in|not|and|or|raise|try|except|None|True|False)$/.test(part)) {
      return (
        <span key={`${lineIndex}-${idx}`} className="font-medium text-[#0000ff] dark:text-[#569cd6]">
          {part}
        </span>
      );
    }
    if (/^(?:FastAPI|HTTPException|len|sum|round|str|int|float|dict|list)$/.test(part)) {
      return (
        <span key={`${lineIndex}-${idx}`} className="text-[#267f99] dark:text-[#4ec9b0]">
          {part}
        </span>
      );
    }
    if (/^\d+(?:\.\d+)?$/.test(part)) {
      return (
        <span key={`${lineIndex}-${idx}`} className="text-[#098658] dark:text-[#b5cea8]">
          {part}
        </span>
      );
    }
    if (/^[a-zA-Z_]\w*$/.test(part) && parts[idx + 1]?.startsWith('(')) {
      return (
        <span key={`${lineIndex}-${idx}`} className="text-[#795e26] dark:text-[#dcdcaa]">
          {part}
        </span>
      );
    }
    return <span key={`${lineIndex}-${idx}`}>{part}</span>;
  });
}

export default function Workspace() {
  const { lang, t, l } = useI18n();
  const { recordTestSubmission, clearAssessment, liveSession } = useBeyondCampus();
  const { session } = useAuth();
  const [task, setTask] = useState(null);
  const [code, setCode] = useState(liveSession.code || '');
  const [showHint, setShowHint] = useState(false);
  const [running, setRunning] = useState(false);
  const [testReport, setTestReport] = useState(liveSession.testReport);
  const [runError, setRunError] = useState('');
  const [applicationRequired, setApplicationRequired] = useState(false);
  const [selectedTestId, setSelectedTestId] = useState(null);
  const [backendHealth, setBackendHealth] = useState(null);
  const [twistSpec, setTwistSpec] = useState(null);
  const [twistReport, setTwistReport] = useState(null);
  const [runningTwist, setRunningTwist] = useState(false);
  const [twistError, setTwistError] = useState('');
  const highlightRef = useRef(null);
  const gutterRef = useRef(null);

  const { telemetryLogs, recordEdit, recordPaste, hydrate, resetTelemetry, pasteThreshold } = useTelemetry();

  const handleRestore = useCallback((saved) => {
    if (typeof saved.code === 'string') setCode(saved.code);
    if (saved.telemetryLogs) hydrate(saved.telemetryLogs);
  }, [hydrate]);

  const { isOnline, syncStatus, lastSavedAt, restoredFromCache, saveNow } = useOfflineSync({
    taskId: task?.id ? accountKey(session) + ':' + task.id : null, code, telemetryLogs, onRestore: handleRestore,
  });

  useEffect(() => {
    let active = true;
    fetchTaskBrief(liveSession.taskId || liveSession.testReport?.taskId || 'task-fastapi-001').then((data) => {
      if (!active) return;
      setTask(data);
      setCode((current) => (current ? current : data.starterCode));
      fetchTaskTwist(data.id).then((tw) => { if (active) setTwistSpec(tw); }).catch(() => {});
    }).catch(err => { if (active) { setApplicationRequired(isApplicationRequired(err)); setRunError(err.message); } });
    fetchBackendHealth().then((health) => {
      if (!active) return;
      setBackendHealth(health);
    });
    return () => { active = false; };
  }, []);

  const codeLines = useMemo(() => code.split('\n'), [code]);

  const handleEditorScroll = (e) => {
    const { scrollTop, scrollLeft } = e.target;
    if (highlightRef.current) { highlightRef.current.scrollTop = scrollTop; highlightRef.current.scrollLeft = scrollLeft; }
    if (gutterRef.current) gutterRef.current.scrollTop = scrollTop;
  };

  const handleReset = () => {
    if (!task || running || runningTwist) return;
    if (!window.confirm(lang === 'hi'
      ? 'इस डिवाइस पर ड्राफ्ट, टेस्ट परिणाम और वर्तमान प्रूफ़ की स्थिति रीसेट होगी। सर्वर पर पहले भेजे गए परिणाम नहीं हटेंगे। जारी रखें?'
      : 'Reset this device’s draft, test results and current proof progress? Earlier server submissions will not be deleted.')) return;
    setCode(task.starterCode);
    setTestReport(null);
    setSelectedTestId(null);
    setTwistReport(null);
    setTwistError('');
    resetTelemetry();
    clearAssessment();
  };

  const handleRunLiveTwist = async () => {
    if (!task || runningTwist) return;
    if (!USE_MOCK_API && !navigator.onLine) {
      setTwistError('Offline — reconnect to run Live Challenge Twist.');
      return;
    }
    setRunningTwist(true);
    setTwistError('');
    try {
      await saveNow();
      const res = await runLiveTwist({ taskId: task.id, code, telemetryLogs });
      setTwistReport(res);
    } catch (err) {
      setTwistError(isApplicationRequired(err) ? applicationRequiredMessage(lang) : err.message || 'Twist check failed. Please retry.');
    } finally {
      setRunningTwist(false);
    }
  };

  const handleRunAndSubmit = async () => {
    if (!task || running) return;
    if (!USE_MOCK_API && !navigator.onLine) { setRunError('Offline — draft saved locally. Reconnect to run tests.'); return; }
    setRunning(true);
    setRunError('');
    setApplicationRequired(false);
    // Retain the last completed attempt until a new report succeeds.
    try {
      await saveNow();
      await evaluateThenApply(
        () => runHiddenTests({ taskId: task.id, code, telemetryLogs }),
        report => {
          setTestReport(report);
          setSelectedTestId(report.results?.[0]?.id ?? null);
          recordTestSubmission(report, telemetryLogs, code);
        }
      );
    } catch (err) {
      setApplicationRequired(isApplicationRequired(err));
      const message = isApplicationRequired(err) ? applicationRequiredMessage(lang) : err.message || (lang === 'hi' ? 'टेस्ट नहीं चल सके। फिर प्रयास करें।' : 'Tests failed to run. Please retry.');
      setRunError(testReport?.submissionId ? message + (lang === 'hi' ? ' पिछला परिणाम सुरक्षित है।' : ' Your previous result is retained.') : message);
    } finally { setRunning(false); }
  };

  const handleEditorKeyDown = (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.target;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      setCode(`${code.slice(0, start)}    ${code.slice(end)}`);
      recordEdit();
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      });
    }
  };

  const formatTime = (iso) => {
    if (!iso) return '';
    try { return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }); } catch { return ''; }
  };

  if (!task) {
    return (
      <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
        <StepRail current="workspace" />
        {runError ? (
          <p role="alert" className="lg-card rounded-xl p-4 text-sm text-[#97350e] dark:text-[#f7bfa9]">{applicationRequired ? <>{applicationRequiredMessage(lang)} <Link to="/candidate/dashboard" className="underline">{lang === "hi" ? "नौकरियाँ देखें" : "Go to job opportunities"}</Link></> : runError}</p>
        ) : (
          <WorkspaceSkeleton label={lang === 'hi' ? 'वर्कस्पेस लोड हो रहा है…' : 'Loading workspace…'} />
        )}
      </div>
    );
  }

  const syncLabel = syncStatus === 'error' ? 'Draft save failed' : syncStatus === 'saving' ? t.status.saving : lastSavedAt ? 'Saved on this device' : 'Draft not yet saved';
  const trustStatus = testReport?.trustSignal || (telemetryLogs.flaggedPastes > 0 ? 'flagged' : null);
  const activeTest = testReport?.results?.find((r) => r.id === selectedTestId) || testReport?.results?.[0] || null;
  const activeWeight = activeTest ? (testReport?.scoreBreakdown || []).find((b) => b.id === activeTest.id) : null;
  const cadencePct = Math.min(100, (telemetryLogs.editsInWindow / 60) * 100);
  const maxPasteLen = telemetryLogs.pasteEvents.reduce((max, ev) => Math.max(max, ev.chars), 0);
  const pastePct = Math.min(100, (maxPasteLen / 120) * 100);
  const tabPct = Math.min(100, (telemetryLogs.tabSwitches / 5) * 100);
  const cadenceHistory = telemetryLogs.windowHistory.slice(-8);

  const engineLabel =
    testReport?.engine === 'vercel-sandbox' || testReport?.engine === 'judge0'
      ? 'Isolated Sandbox'
      : testReport?.engine === 'local-python'
      ? 'Local Python (development)'
      : 'Simulated preview runner';
  const isFastApiTask =
    task.id === 'task-fastapi-001' ||
    (Array.isArray(task.stack) && task.stack.some((s) => /fastapi/i.test(String(s)))) ||
    /\bFastAPI\b/.test(task.starterCode || '');
  const hiddenTestCount =
    (Array.isArray(task.hiddenTestsPreview?.[lang]) && task.hiddenTestsPreview[lang].length) ||
    (Array.isArray(task.hiddenTestsPreview?.en) && task.hiddenTestsPreview.en.length) ||
    0;
  const editorTitle = isFastApiTask ? 'solution.py (FastAPI)' : t.workspace.editorTitle;
  const hiddenEvalNote = isFastApiTask
    ? (lang === 'hi'
        ? `सबमिट पर ${hiddenTestCount || 5} छिपे हुए यूनिट टेस्ट आपके FastAPI एंडपॉइंट की जाँच करेंगे`
        : `${hiddenTestCount || 5} hidden unit tests evaluate your FastAPI endpoint on submit`)
    : hiddenTestCount > 0
    ? (lang === 'hi'
        ? `सबमिट पर ${hiddenTestCount} छिपे हुए यूनिट टेस्ट आपके Python समाधान की जाँच करेंगे`
        : `${hiddenTestCount} hidden unit tests evaluate your Python solution on submit`)
    : t.workspace.hiddenEvalNote;

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">{task.title[lang]}</h1>
          <p className="mt-1 text-xs text-[#575757] dark:text-[#7a7a7a]">
            {restoredFromCache ? `${t.workspace.restoredNote} · ` : ''}
            <span className="font-mono-tabular">{syncLabel}</span>{lastSavedAt ? ` (${formatTime(lastSavedAt)})` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {backendHealth && (
            <span
              className="lg-well font-mono-tabular inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium text-[#343434] dark:text-[#a7a7a7]"
              title={
                backendHealth.ok
                  ? 'Execution environment & assessment service connected'
                  : 'Reconnecting to assessment service'
              }
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${backendHealth.ok ? 'bg-[#16a34a] dark:bg-[#4ade80]' : 'bg-[#9a9a9a]'}`}
                aria-hidden="true"
              />
              {backendHealth.ok
                ? (backendHealth.ai?.configured ? 'Evaluation Ready' : 'Evaluation connected · AI unavailable')
                : (USE_MOCK_API ? 'Preview Mode' : 'Connecting — retry')}
            </span>
          )}
          <span className="lg-well font-mono-tabular inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium text-[#343434] dark:text-[#a7a7a7]">
            <Clock className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
            {task.durationMinutes} {t.workspace.minUnit}
          </span>
          {trustStatus ? <EvidenceBadge status={trustStatus} /> : <span className="text-xs">Assessment pending</span>}
        </div>
      </div>

      <StepRail current="workspace" />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="flex flex-col gap-4 lg:col-span-8">
          <div className="lg-card overflow-hidden rounded-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e0dcd4] bg-[#f5f3f1] px-4 py-2.5 dark:border-[#34312e] dark:bg-[#161615]">
              <div className="flex items-center gap-2">
                <span className="font-mono-tabular text-xs font-semibold text-[#252422] dark:text-[#fffcf2]">{editorTitle}</span>
                <span className="font-mono-tabular rounded border border-[#d6d0c6] bg-[#fffefc] px-1.5 py-0.5 text-[10px] text-[#403d39] dark:border-[#403d39] dark:bg-[#252422] dark:text-[#b6b2ad]">Python 3.11</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => setShowHint((p) => !p)} className="lg-pill inline-flex h-7 items-center gap-1.5 px-3 text-[11px] font-medium">
                  <Lightbulb className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                  <span>{showHint ? t.workspace.hideHint : t.workspace.hintToggle}</span>
                </button>
                <button type="button" onClick={handleReset} disabled={running || runningTwist} className="lg-pill inline-flex h-7 items-center gap-1.5 px-3 text-[11px] font-medium">
                  <RotateCcw className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
                  <span>{t.workspace.resetCode}</span>
                </button>
              </div>
            </div>

            {showHint && (
              <div className="border-b border-[#f39f7e]/70 bg-[#fbdfd4]/45 px-4 py-2.5 text-xs leading-relaxed text-[#403d39] dark:border-[#652309] dark:bg-[#321205]/45 dark:text-[#f7bfa9]">
                {task.solutionHint[lang]}
              </div>
            )}

            <div className="relative flex h-[420px] overflow-hidden bg-[#ffffff] dark:bg-[#1e1e1e]">
              <div ref={gutterRef} aria-hidden="true" className="code-editor w-11 shrink-0 select-none overflow-hidden border-r border-[#d2dbe7] bg-[#f6f8fa] py-4 pr-2.5 text-right text-[13px] leading-6 text-[#6e7781] dark:border-[#2d2d2d] dark:bg-[#181818] dark:text-[#858585]">
                {codeLines.map((_, idx) => <div key={idx} className="tabular-nums">{idx + 1}</div>)}
              </div>
              <div className="relative flex-1 overflow-hidden">
                <pre ref={highlightRef} aria-hidden="true" className="code-editor pointer-events-none m-0 h-full w-full overflow-hidden whitespace-pre p-4 text-[13px] leading-6 text-[#24292f] dark:text-[#d4d4d4]">
                  {codeLines.map((line, idx) => <div key={idx}>{renderHighlightedLine(line, idx)}{line.length === 0 ? ' ' : null}</div>)}
                </pre>
                <label htmlFor="bc-code-editor" className="sr-only">{isFastApiTask ? 'Python FastAPI code editor' : 'Python code editor'}</label>
                <textarea
                  id="bc-code-editor"
                  value={code}
                  onChange={(e) => { setCode(e.target.value); recordEdit(); }}
                  onKeyDown={handleEditorKeyDown}
                  onPaste={(e) => { const txt = e.clipboardData?.getData('text') || ''; if (txt.length > 0) recordPaste(txt.length); }}
                  onScroll={handleEditorScroll}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  wrap="off"
                  className="code-editor absolute inset-0 h-full w-full resize-none overflow-auto whitespace-pre border-0 bg-transparent p-4 text-[13px] leading-6 text-transparent caret-[#0b132b] selection:bg-[#3154bd]/25 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#3154bd]/50 dark:caret-[#aeafad] dark:selection:bg-[#264f78]/70"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e0dcd4] bg-[#f5f3f1] px-4 py-2.5 dark:border-[#34312e] dark:bg-[#161615]">
              <div className="font-mono-tabular flex flex-wrap items-center gap-3 text-[11px] text-[#6a655e] dark:text-[#928c84]">
                <span>{codeLines.length} {t.workspace.linesLabel}</span><span aria-hidden="true">·</span><span>{t.workspace.spacesLabel}</span><span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[#eb5e28]" aria-hidden="true" />{t.workspace.autoSaveLabel}</span>
              </div>
              <button type="button" onClick={handleRunAndSubmit} disabled={running} className="lg-pill-primary inline-flex h-8 items-center gap-1.5 px-4 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60">
                {running ? <><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /><span>{t.workspace.running}</span></> : <><Play className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" /><span>{t.workspace.runSubmit}</span></>}
              </button>
            </div>
          </div>

          <div className={`lg-card overflow-hidden rounded-xl ${testReport ? (testReport.passedCount === testReport.totalCount ? 'border-[#eb5e28]' : 'border-dashed border-[#ca4713] dark:border-[#ef7f53]') : ''}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e0dcd4] bg-[#f5f3f1] px-4 py-2.5 dark:border-[#34312e] dark:bg-[#161615]">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">
                  {t.workspace.testResultsTitle}
                </h2>
                {testReport && (
                  <>
                    <span className="lg-well font-mono-tabular rounded-full px-2 py-0.5 text-[10px] font-semibold text-[#343434] dark:text-[#ccc5b9]">
                      {engineLabel}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#575757] dark:text-[#7a7a7a]">
                      {testReport.submissionId}
                      {testReport.executionTime ? ` · ${testReport.executionTime}s` : ''}
                      {testReport.memoryKb ? ` · ${testReport.memoryKb} KB` : ''}
                    </span>
                  </>
                )}
              </div>
              {testReport && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="lg-well font-mono-tabular rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-[#000000] dark:text-[#e4e4e4]">
                    {testReport.passedCount}/{testReport.totalCount} {t.workspace.passed}
                  </span>
                  {typeof testReport.codingScore === 'number' && (
                    <span className="lg-pill-dark font-mono-tabular inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-semibold">
                      Score: {testReport.codingScore}/100
                    </span>
                  )}
                  <EvidenceBadge status={testReport.trustSignal} />
                </div>
              )}
            </div>

            {runError && <p role="alert" className="p-3 text-sm text-red-600">{runError}{applicationRequired && <Link to="/candidate/dashboard" className="ml-2 underline">{lang === "hi" ? "नौकरियाँ देखें" : "Go to job opportunities"}</Link>}</p>}
            {testReport?.submissionId && code !== liveSession.code && <p role="status" className="p-3 text-xs">{lang === 'hi' ? 'ये परिणाम पहले जाँचे गए कोड के हैं। नया ड्राफ्ट अभी जाँचा नहीं गया है।' : 'These results are for your last tested code, not your edited draft. Run tests again to evaluate the new code.'}</p>}
            {testReport?.fallbackReason && (
              <div className="border-b border-[#f39f7e]/70 bg-[#fbdfd4]/45 px-4 py-2 text-[11px] text-[#652309] dark:border-[#652309] dark:bg-[#321205]/45 dark:text-[#f7bfa9]">
                {testReport.engine === 'local-python' ? 'Local development tests' : ['judge0','vercel-sandbox'].includes(testReport.engine) ? 'Isolated runner' : 'Simulated preview (not real execution)'} ({testReport.fallbackReason}).
              </div>
            )}

            {testReport?.stderr && (
              <pre className="code-editor max-h-28 overflow-x-auto border-b border-[#e0dcd4] bg-red-50 px-4 py-2.5 text-[11px] text-red-900 dark:border-[#34312e] dark:bg-red-950/30 dark:text-red-200">
                {testReport.stderr}
              </pre>
            )}

            {!testReport ? (
              <div className="flex items-center gap-2.5 px-4 py-5 text-xs text-[#575757] dark:text-[#7a7a7a]">
                <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                <span>{hiddenEvalNote}</span>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 divide-y divide-[#e0dcd4] md:grid-cols-12 md:divide-x md:divide-y-0 dark:divide-[#34312e]">
                  <ul className="divide-y divide-[#e0dcd4] md:col-span-5 dark:divide-[#34312e]">
                    {testReport.results.map((res, idx) => {
                      const wt = (testReport.scoreBreakdown || []).find((b) => b.id === res.id);
                      return (
                        <li key={res.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedTestId(res.id)}
                            className={`flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs transition-colors ${
                              activeTest?.id === res.id ? 'bg-[#fbdfd4]/45 text-[#252422] dark:bg-[#321205]/45 dark:text-[#fffcf2]' : 'text-[#403d39] hover:bg-[#f5f3f1] dark:text-[#aba8a4] dark:hover:bg-[#252422]'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2 font-medium">
                              {res.passed ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#16a34a] dark:text-[#4ade80]" strokeWidth={1.9} aria-hidden="true" /> : <XCircle className="h-3.5 w-3.5 shrink-0 text-[#dc2626] dark:text-[#f87171]" strokeWidth={1.9} aria-hidden="true" />}
                              <span className="truncate">{t.workspace.testCaseLabel} {idx + 1}</span>
                            </span>
                            {wt ? (
                              <span className="font-mono-tabular shrink-0 text-[10px] opacity-75">{wt.earned}/{wt.weight} pts</span>
                            ) : (
                              <Lock className="h-3 w-3 shrink-0 opacity-50" strokeWidth={1.5} aria-hidden="true" />
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  {activeTest && (
                    <div className="flex flex-col justify-between gap-4 p-4 md:col-span-7">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11px] text-[#575757] dark:text-[#8a9bcd]">{t.workspace.assertionLabel}</p>
                          {activeWeight && (
                            <span className="font-mono-tabular text-[11px] font-semibold text-[#575757] dark:text-[#a7a7a7]">
                              {activeWeight.earned}/{activeWeight.weight} pts
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[13px] font-medium text-[#0b132b] dark:text-[#e4e4e4]">{l(activeTest.name)}</p>
                        <div className="lg-well mt-3 rounded-lg p-3">
                          <p className={`code-editor text-xs leading-relaxed ${activeTest.passed ? 'text-[#15803d] dark:text-[#86efac]' : 'text-[#b91c1c] dark:text-[#fca5a5]'}`}>{activeTest.detail}</p>
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <Link to="/candidate/viva" className="lg-pill-dark inline-flex h-8 items-center gap-1.5 px-4 text-xs font-semibold">
                          <span>{t.workspace.nextViva}</span>
                          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                {testReport.skillSignals && testReport.trustSignals && (
                  <div className="grid grid-cols-1 gap-3 border-t border-[#e0dcd4] bg-[#f5f3f1]/60 p-4 sm:grid-cols-2 dark:border-[#34312e] dark:bg-[#161615]/60">
                    <div className="lg-well rounded-lg p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#575757] dark:text-[#7a7a7a]">Skill Signals</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {Object.entries(testReport.skillSignals).map(([key, val]) => (
                          <span
                            key={key}
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                              val === 'strong'
                                ? 'border-[#16a34a]/40 bg-[#16a34a]/10 text-[#15803d] dark:border-[#4ade80]/30 dark:text-[#86efac]'
                                : val === 'pending'
                                ? 'border-[#d6d0c6] bg-white/70 text-[#575757] dark:border-[#34312e] dark:bg-[#1e1e1e] dark:text-[#a7a7a7]'
                                : 'border-[#ca4713]/40 bg-[#fbdfd4]/60 text-[#652309] dark:border-[#ef7f53]/40 dark:bg-[#321205]/60 dark:text-[#f7bfa9]'
                            }`}
                          >
                            {key.replace(/([A-Z])/g, ' $1').trim()}: {val}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="lg-well rounded-lg p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#575757] dark:text-[#7a7a7a]">Trust &amp; Cadence</p>
                        <span className="font-mono-tabular text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">
                          {testReport.trustSignals.trustScore}/100
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-medium text-[#252422] dark:text-[#e4e4e4]">
                        {testReport.trustSignals.cadenceProfile} · {testReport.trustSignals.reviewRecommendation}
                      </p>
                      {testReport.trustSignals.reasons?.[0] && (
                        <p className="mt-0.5 text-[11px] text-[#575757] dark:text-[#8f8f8f]">
                          {testReport.trustSignals.reasons[0]}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {testReport && twistSpec && (
            <div className="lg-card overflow-hidden rounded-xl border-[#f39f7e] dark:border-[#97350e]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e0dcd4] bg-[#fbdfd4]/35 px-4 py-2.5 dark:border-[#34312e] dark:bg-[#321205]/40">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-[#eb5e28]" aria-hidden="true" />
                  <h2 className="text-xs font-semibold text-[#252422] dark:text-[#fffcf2]">
                    {l(twistSpec.twistTitle)}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleRunLiveTwist}
                  disabled={runningTwist}
                  className="lg-pill-primary inline-flex h-7 items-center gap-1.5 px-3 text-[11px] font-semibold disabled:opacity-60"
                >
                  {runningTwist ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : <Play className="h-3 w-3" aria-hidden="true" />}
                  <span>{lang === 'hi' ? 'लाइव ट्विस्ट जाँचें' : 'Verify Live Twist'}</span>
                </button>
              </div>
              <div className="space-y-3 p-4 text-xs">
                <p className="leading-relaxed text-[#403d39] dark:text-[#ccc5b9]">
                  {l(twistSpec.twistPrompt)}
                </p>
                {twistError && <p role="alert" className="text-red-600">{twistError}</p>}
                {twistReport && (
                  <div className="space-y-2 border-t border-[#e0dcd4] pt-3 dark:border-[#34312e]">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#252422] dark:text-[#fffcf2]">
                        {lang === 'hi' ? 'ट्विस्ट परिणाम' : 'Twist Results'}: {twistReport.passedCount}/{twistReport.totalCount}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#575757] dark:text-[#8f8f8f]">{twistReport.engine}</span>
                    </div>
                    <ul className="space-y-1.5">
                      {twistReport.results.map((item) => (
                        <li key={item.id} className="lg-well flex items-start justify-between gap-2 rounded-lg px-3 py-2">
                          <span className="flex items-start gap-2">
                            {item.passed ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16a34a] dark:text-[#4ade80]" aria-hidden="true" /> : <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#dc2626] dark:text-[#f87171]" aria-hidden="true" />}
                            <span>
                              <span className="block font-medium text-[#252422] dark:text-[#fffcf2]">{item.name}</span>
                              <span className="block text-[11px] text-[#575757] dark:text-[#8f8f8f]">{item.detail}</span>
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        <aside className="lg:col-span-4">
          <details className="lg-card rounded-xl p-3">
            <summary className="cursor-pointer text-xs font-semibold">
              {lang === 'hi' ? 'मूल्यांकन की गतिविधि और साक्ष्य' : 'Assessment activity & evidence'}
              {telemetryLogs.flaggedPastes > 0 && <span className="ml-2 text-[#ca4713] dark:text-[#ef7f53]">{lang === 'hi' ? 'समीक्षा संकेत' : 'Review signal'} ({telemetryLogs.flaggedPastes})</span>}
            </summary>
            <div className="mt-3 flex flex-col gap-4">
          <div className="lg-card rounded-xl p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-[#575757] dark:text-[#7a7a7a]">{t.workspace.keystrokesLabel}</p>
              <span className="h-1.5 w-1.5 rounded-full bg-[#eb5e28]" aria-hidden="true" />
            </div>
            <p className="font-display tabular-nums mt-2 text-[30px] font-semibold leading-none text-[#252422] dark:text-[#fffcf2]">{telemetryLogs.editsInWindow}</p>
            <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[#e0dcd4] dark:bg-[#34312e]">
              <div className="h-full rounded-full bg-[#eb5e28] transition-[transform] duration-200" style={{ width: '100%', transformOrigin: 'left center', transform: `scaleX(${Math.max(0.02, cadencePct / 100)})` }} />
            </div>
            <p className="font-mono-tabular mt-2 text-[11px] text-[#575757] dark:text-[#7a7a7a]">{t.workspace.keystrokesTotalLabel}: {telemetryLogs.totalEdits}</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="lg-card rounded-xl p-4">
              <p className="text-xs text-[#575757] dark:text-[#7a7a7a]">{t.workspace.pasteBurstsTitle}</p>
              <p className="font-display tabular-nums mt-2 text-[26px] font-semibold leading-none text-[#000000] dark:text-[#e4e4e4]">{String(telemetryLogs.pasteEvents.length).padStart(2, '0')}</p>
              <div className="relative mt-3 h-1 w-full rounded-full bg-[#e0dcd4] dark:bg-[#34312e]">
                <div className={`h-full rounded-full transition-[transform] duration-200 ${telemetryLogs.flaggedPastes > 0 ? 'bg-[#ca4713] dark:bg-[#ef7f53]' : 'bg-[#6a655e] dark:bg-[#ccc5b9]'}`} style={{ width: '100%', transformOrigin: 'left center', transform: `scaleX(${Math.max(0, pastePct / 100)})` }} />
              </div>
              <p className="font-mono-tabular mt-2 text-[11px] text-[#575757] dark:text-[#7a7a7a]">&gt;{pasteThreshold}c: {telemetryLogs.flaggedPastes}</p>
            </div>

            <div className="lg-card rounded-xl p-4">
              <p className="text-xs text-[#575757] dark:text-[#7a7a7a]">{t.workspace.tabSwitchLabel}</p>
              <p className="font-display tabular-nums mt-2 text-[26px] font-semibold leading-none text-[#000000] dark:text-[#e4e4e4]">{String(telemetryLogs.tabSwitches).padStart(2, '0')}</p>
              <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[#e0dcd4] dark:bg-[#34312e]">
                <div className="h-full rounded-full bg-[#6a655e] transition-[transform] duration-200 dark:bg-[#b6b2ad]" style={{ width: '100%', transformOrigin: 'left center', transform: `scaleX(${Math.max(0, tabPct / 100)})` }} />
              </div>
              <p className="mt-2 text-[11px] text-[#575757] dark:text-[#7a7a7a]">{t.workspace.focusEventsLabel}</p>
            </div>
          </div>

          <div className="lg-card rounded-xl p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">{t.workspace.cadenceHistoryTitle}</h2>
              <span className="text-[11px] text-[#575757] dark:text-[#7a7a7a]">{t.workspace.metadataOnlyLabel}</span>
            </div>
            <div className="lg-well mt-3 flex h-14 items-end gap-1.5 rounded-lg p-2">
              {Array.from({ length: 8 }).map((_, idx) => {
                const slot = cadenceHistory[idx];
                const isCurrent = idx === 7;
                const value = isCurrent ? telemetryLogs.editsInWindow : slot?.count ?? 0;
                const hPct = Math.max(12, Math.min(100, (value / 40) * 100));
                return (
                  <div key={idx} className="flex h-full flex-1 items-end" title={`${value} edits`}>
                    <div className={`w-full rounded-[2px] ${isCurrent ? 'bg-[#eb5e28]' : value > 0 ? 'bg-[#6a655e] dark:bg-[#928c84]' : 'bg-[#e0dcd4] dark:bg-[#34312e]'}`} style={{ height: `${hPct}%` }} />
                  </div>
                );
              })}
            </div>
            <div className="mt-4 border-t border-[#e0dcd4] pt-3.5 dark:border-[#34312e]">
              <h3 className="text-xs font-medium text-[#575757] dark:text-[#7a7a7a]">{t.workspace.recentEvents}</h3>
              {telemetryLogs.pasteEvents.length === 0 && telemetryLogs.totalEdits === 0 ? (
                <p className="mt-2 text-xs text-[#575757] dark:text-[#7a7a7a]">{t.workspace.noEvents}</p>
              ) : (
                <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto">
                  {telemetryLogs.pasteEvents.map((ev) => (
                    <li key={ev.id} className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-xs ${ev.flagged ? 'border-dashed border-[#ca4713] bg-[#fbdfd4]/45 text-[#652309] dark:border-[#ef7f53] dark:bg-[#321205]/45 dark:text-[#f7bfa9]' : 'lg-well text-[#252422] dark:text-[#fffcf2]'}`}>
                      <span className="font-mono-tabular">{t.workspace.pastePrefix} {ev.chars}c</span>
                      <span className="font-mono-tabular text-[11px] opacity-75">{formatTime(ev.timestamp)}</span>
                    </li>
                  ))}
                  {telemetryLogs.totalEdits > 0 && (
                    <li className="lg-well flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-xs text-[#000000] dark:text-[#e4e4e4]">
                      <span>{t.workspace.activeEditsLabel} ({telemetryLogs.totalEdits})</span>
                      <span className="font-mono-tabular text-[11px] font-semibold">{t.workspace.liveLabel}</span>
                    </li>
                  )}
                </ul>
              )}
            </div>
          </div>
            </div>
          </details>
        </aside>
      </div>
    </div>
  );
}
