import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardCheck,
  ArrowLeft,
  ArrowRight,
  Activity,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  Lock,
} from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import EvidenceBadge from '../../components/EvidenceBadge';

export default function Console() {
  const { t } = useI18n();
  const {
    candidates,
    scoresLocked,
    updateReviewerDecision,
    resetDemoWorkflow,
  } = useBeyondCampus();

  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState('BC-103');
  const [noteInput, setNoteInput] = useState('');

  const filtered = candidates.filter((c) => {
    if (filter === 'flagged') {
      return c.evidenceStatus === 'flagged' || c.evidenceStatus === 'cleared';
    }
    if (filter === 'verified') {
      return c.evidenceStatus === 'verified';
    }
    return true;
  });

  const active =
    filtered.find((c) => c.id === selectedId) ||
    candidates.find((c) => c.id === selectedId) ||
    candidates[0];

  useEffect(() => {
    if (active) {
      setNoteInput(active.reviewerDecision?.note || '');
    }
  }, [active?.id]);

  const handleDecision = (status) => {
    if (!active || scoresLocked) return;
    updateReviewerDecision(active.id, status, noteInput);
  };

  const cadence = active?.telemetry?.editCadence || [];
  const maxCadence = Math.max(10, ...cadence);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.task.backHome}</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetDemoWorkflow}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t.reviewer.resetDemo}</span>
          </button>
          <Link
            to="/recruiter/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#065f46] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#059669]"
          >
            <span>{t.nav.recruiter}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="mt-4">
        <h1 className="flex items-center gap-2.5 text-2xl font-bold text-slate-900 sm:text-3xl">
          <ClipboardCheck className="h-6 w-6 text-[#059669]" />
          <span>{t.reviewer.title}</span>
        </h1>
        <p className="mt-1 text-sm text-slate-600">{t.reviewer.subtitle}</p>
      </div>

      {scoresLocked && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-950">
          <Lock className="h-4 w-4 shrink-0 text-amber-700" />
          <span>{t.reviewer.lockedWarning}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="mt-5 flex flex-wrap gap-2">
        {[
          { key: 'all', label: `${t.reviewer.filterAll} (${candidates.length})` },
          {
            key: 'flagged',
            label: `${t.reviewer.filterFlagged} (${
              candidates.filter(
                (c) => c.evidenceStatus === 'flagged' || c.evidenceStatus === 'cleared'
              ).length
            })`,
          },
          {
            key: 'verified',
            label: `${t.reviewer.filterVerified} (${
              candidates.filter((c) => c.evidenceStatus === 'verified').length
            })`,
          },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              filter === tab.key
                ? 'bg-[#065f46] text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Candidate Queue List */}
        <aside className="space-y-2.5 lg:col-span-4">
          {filtered.map((c) => {
            const isSelected = active?.id === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className={`w-full rounded-2xl border p-4 text-left transition-all ${
                  isSelected
                    ? 'border-[#059669] bg-emerald-50/50 ring-1 ring-[#059669]'
                    : 'border-slate-200 bg-white hover:border-emerald-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">
                    {c.id} · {c.label}
                  </span>
                  <EvidenceBadge status={c.evidenceStatus} />
                </div>
                <p className="mt-1.5 text-xs text-slate-600">
                  {c.testsPassed}/{c.testsTotal} tests · Rubric {c.rubricScore}/100
                </p>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                  {c.reviewerDecision.note}
                </p>
              </button>
            );
          })}
        </aside>

        {/* Blind Evidence & Decision Panel */}
        {active && (
          <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Blind Submission Audit (Identity Masked)
                </span>
                <h2 className="mt-1 text-xl font-bold text-slate-900">
                  {active.id} · {active.label}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-800">
                  {active.testsPassed}/{active.testsTotal} tests · {active.rubricScore}/100
                </span>
                <EvidenceBadge status={active.evidenceStatus} />
              </div>
            </div>

            {/* Telemetry Metrics */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <span className="text-xs text-slate-500">{t.reviewer.totalEdits}</span>
                <p className="mt-0.5 text-lg font-bold text-slate-900">
                  {active.telemetry.keystrokesTotal}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <span className="text-xs text-slate-500">{t.reviewer.pasteBursts}</span>
                <p className="mt-0.5 text-lg font-bold text-slate-900">
                  {active.telemetry.pasteBursts}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    (max {active.telemetry.maxPasteLength}c)
                  </span>
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <span className="text-xs text-slate-500">{t.reviewer.tabSwitches}</span>
                <p className="mt-0.5 text-lg font-bold text-slate-900">
                  {active.telemetry.tabSwitches}
                </p>
              </div>
            </div>

            {/* 30s Edit Cadence Timeline */}
            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <Activity className="h-3.5 w-3.5 text-[#059669]" />
                <span>{t.reviewer.cadenceTitle}</span>
              </h3>
              {cadence.length > 0 ? (
                <div className="mt-2 flex h-24 items-end gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  {cadence.map((val, idx) => {
                    const heightPct = Math.max(12, Math.round((val / maxCadence) * 100));
                    const isSpike = val > 75 && active.telemetry.maxPasteLength > 40;
                    return (
                      <div key={idx} className="flex flex-1 flex-col items-center gap-1">
                        <div
                          title={`Bucket ${idx + 1}: ${val} edits`}
                          style={{ height: `${heightPct}%` }}
                          className={`w-full rounded-t-md ${
                            isSpike ? 'bg-amber-500' : 'bg-[#059669]'
                          }`}
                        />
                        <span className="text-[10px] text-slate-500">
                          {(idx + 1) * 30}s
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-2 rounded-xl border border-dashed border-slate-200 p-3 text-xs text-slate-500">
                  No 30s cadence buckets recorded yet.
                </p>
              )}

              {active.telemetry.flaggedEvents?.length > 0 && (
                <ul className="mt-2 space-y-1.5">
                  {active.telemetry.flaggedEvents.map((ev) => (
                    <li
                      key={ev.id}
                      className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950"
                    >
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                      <span>{ev.reason}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Redacted Defense Transcript */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {t.reviewer.transcriptTitle}
              </h3>
              <div className="mt-2 space-y-2.5">
                {(active.vivaTranscript || []).map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
                  >
                    <p className="font-semibold text-slate-900">Q: {item.q}</p>
                    <p className="mt-1 leading-relaxed text-slate-700">
                      A: {item.a}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Reviewer Action Controls */}
            <div className="border-t border-slate-100 pt-4">
              <label
                htmlFor="reviewer-note"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                {t.reviewer.decisionNoteLabel}
              </label>
              <textarea
                id="reviewer-note"
                rows={2}
                disabled={scoresLocked}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#059669] focus:outline-none disabled:bg-slate-100"
              />

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={scoresLocked}
                  onClick={() => handleDecision('cleared')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-100 disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{t.reviewer.clearFlag}</span>
                </button>
                <button
                  type="button"
                  disabled={scoresLocked}
                  onClick={() => handleDecision('flagged')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
                >
                  <AlertTriangle className="h-4 w-4" />
                  <span>{t.reviewer.upholdFlag}</span>
                </button>
                <button
                  type="button"
                  disabled={scoresLocked}
                  onClick={() => handleDecision('verified')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#065f46] px-4 py-2 text-xs font-semibold text-white hover:bg-[#059669] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{t.reviewer.markVerified}</span>
                </button>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
