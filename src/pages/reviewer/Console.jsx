import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ClipboardCheck,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  Keyboard,
  AppWindow,
  ClipboardPaste,
} from 'lucide-react';
import { fetchCandidates, fetchShortlistCutoff } from '../../services/api';
import EvidenceBadge from '../../components/EvidenceBadge';
import ScoreRing from '../../components/ScoreRing';

export default function Console() {
  const [candidates, setCandidates] = useState([]);
  const [cutoff, setCutoff] = useState(75);
  const [selectedId, setSelectedId] = useState('BC-103');
  const [decisions, setDecisions] = useState({});

  useEffect(() => {
    fetchCandidates().then((data) => {
      setCandidates(data);
      const initial = {};
      data.forEach((c) => {
        initial[c.id] = c.evidenceStatus;
      });
      setDecisions(initial);
    });
    fetchShortlistCutoff().then(setCutoff);
  }, []);

  const activeCandidate =
    candidates.find((c) => c.id === selectedId) || candidates[0] || null;

  const activeStatus = activeCandidate
    ? decisions[activeCandidate.id] || activeCandidate.evidenceStatus
    : 'verified';

  const handleDecision = (candidateId, status) => {
    setDecisions((prev) => ({ ...prev, [candidateId]: status }));
  };

  const flaggedCount = candidates.filter(
    (c) => (decisions[c.id] || c.evidenceStatus) === 'flagged'
  ).length;
  const clearedCount = candidates.filter(
    (c) => (decisions[c.id] || c.evidenceStatus) === 'cleared'
  ).length;
  const verifiedCount = candidates.filter(
    (c) => (decisions[c.id] || c.evidenceStatus) === 'verified'
  ).length;

  const kpis = [
    {
      label: 'Submissions',
      value: candidates.length,
      pct: candidates.length ? 100 : 0,
      Icon: ClipboardCheck,
    },
    {
      label: 'Verified clean',
      value: verifiedCount,
      pct: candidates.length ? (verifiedCount / candidates.length) * 100 : 0,
      Icon: CheckCircle2,
    },
    {
      label: 'Cleared live',
      value: clearedCount,
      pct: candidates.length ? (clearedCount / candidates.length) * 100 : 0,
      Icon: ShieldCheck,
    },
    {
      label: 'Active flags',
      value: flaggedCount,
      pct: candidates.length ? (flaggedCount / candidates.length) * 100 : 0,
      Icon: AlertTriangle,
    },
  ];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-[#A3B1C2] dark:hover:text-[#EEF2F6]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Back to Home</span>
          </Link>
          <h1 className="mt-2 text-2xl font-medium tracking-[-0.02em] text-slate-900 sm:text-3xl dark:text-[#EEF2F6]">
            Reviewer Console
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#A3B1C2]">
            Inspect edit and paste telemetry alongside redacted viva summaries before issuing a human clearance decision
          </p>
        </div>
        <span className="font-mono-tabular rounded-full border border-slate-900/[0.08] bg-white px-3 py-1 text-xs font-medium text-slate-700 dark:border-white/[0.1] dark:bg-[#111926] dark:text-[#A3B1C2]">
          Shortlist cutoff: {cutoff}
        </span>
      </div>

      {/* KPI Strip (inspired by Image 1 Hiring Flow) */}
      <section className="bc-enter mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map(({ label, value, pct, Icon }) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-900/[0.08] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/[0.09] dark:bg-[#111926] dark:shadow-none"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-[#8896AA]">
                  {label}
                </p>
                <p className="font-mono-tabular mt-1.5 text-2xl font-medium text-slate-900 dark:text-[#EEF2F6]">
                  {value}
                </p>
              </div>
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-900/[0.08] bg-slate-50 text-slate-600 dark:border-white/[0.08] dark:bg-[#192334] dark:text-[#A3B1C2]">
                <Icon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </span>
            </div>
            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
              <div
                className="h-full rounded-full bg-[#059669] dark:bg-[#10B981]"
                style={{ width: `${Math.max(4, pct)}%` }}
              />
            </div>
          </div>
        ))}
      </section>

      {/* Queue + Detail Split */}
      <div className="bc-enter bc-delay-1 mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Flag Queue */}
        <section className="rounded-2xl border border-slate-900/[0.08] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-4 dark:border-white/[0.09] dark:bg-[#111926] dark:shadow-none">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-medium text-slate-900 dark:text-[#EEF2F6]">
              Review queue
            </h2>
            <span className="font-mono-tabular text-xs text-slate-500 dark:text-[#8896AA]">
              {candidates.length} entries
            </span>
          </div>

          <ul className="mt-4 space-y-2.5">
            {candidates.map((c) => {
              const status = decisions[c.id] || c.evidenceStatus;
              const isSelected = activeCandidate?.id === c.id;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full rounded-xl border p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B]/40 ${
                      isSelected
                        ? 'border-[#064E3B]/35 bg-emerald-50/50 dark:border-emerald-500/40 dark:bg-emerald-500/[0.08]'
                        : 'border-slate-900/[0.07] bg-slate-50/70 hover:bg-slate-50 dark:border-white/[0.07] dark:bg-[#0E1520] dark:hover:bg-[#192334]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-sm font-medium text-slate-900 dark:text-[#EEF2F6]">
                        {c.id}
                      </span>
                      <EvidenceBadge status={status} />
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-[#A3B1C2]">
                      {c.label} · {c.testsPassed}/{c.testsTotal} tests ·{' '}
                      <span className="font-mono-tabular">{c.rubricScore}/100</span>
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-[#8896AA]">
                      Max paste: {c.telemetry.maxPasteLength} chars · Tab switches:{' '}
                      {c.telemetry.tabSwitches}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Right: Selected Candidate Dossier */}
        {activeCandidate && (
          <section className="rounded-2xl border border-slate-900/[0.08] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-8 dark:border-white/[0.09] dark:bg-[#111926] dark:shadow-none">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-900/[0.07] pb-5 dark:border-white/[0.07]">
              <div className="flex items-center gap-4">
                <ScoreRing
                  score={activeCandidate.rubricScore}
                  max={100}
                  size={68}
                  strokeWidth={6}
                  tone={
                    activeCandidate.rubricScore >= cutoff
                      ? 'emerald'
                      : activeStatus === 'cleared'
                      ? 'sky'
                      : 'amber'
                  }
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-mono-tabular text-xl font-medium text-slate-900 dark:text-[#EEF2F6]">
                      {activeCandidate.id}
                    </h2>
                    <span className="text-sm text-slate-500 dark:text-[#8896AA]">
                      {activeCandidate.label}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8896AA]">
                    Identity redacted until Recruiter Reveal Gate
                  </p>
                </div>
              </div>
              <EvidenceBadge status={activeStatus} />
            </div>

            {/* Telemetry Breakdown */}
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-900/[0.07] bg-slate-50 p-3.5 dark:border-white/[0.07] dark:bg-[#0E1520]">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-[#8896AA]">
                  <Keyboard className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>Total keystrokes</span>
                </div>
                <p className="font-mono-tabular mt-1 text-xl font-medium text-slate-900 dark:text-[#EEF2F6]">
                  {activeCandidate.telemetry.keystrokesTotal}
                </p>
              </div>
              <div
                className={`rounded-xl border p-3.5 ${
                  activeCandidate.telemetry.maxPasteLength > 40
                    ? 'border-amber-300 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/12'
                    : 'border-slate-900/[0.07] bg-slate-50 dark:border-white/[0.07] dark:bg-[#0E1520]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-[#A3B1C2]">
                  <ClipboardPaste className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>Max paste burst</span>
                </div>
                <p className="font-mono-tabular mt-1 text-xl font-medium text-slate-900 dark:text-[#EEF2F6]">
                  {activeCandidate.telemetry.maxPasteLength} chars
                </p>
              </div>
              <div className="rounded-xl border border-slate-900/[0.07] bg-slate-50 p-3.5 dark:border-white/[0.07] dark:bg-[#0E1520]">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-[#8896AA]">
                  <AppWindow className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>Tab switches</span>
                </div>
                <p className="font-mono-tabular mt-1 text-xl font-medium text-slate-900 dark:text-[#EEF2F6]">
                  {activeCandidate.telemetry.tabSwitches}
                </p>
              </div>
            </div>

            {/* Flagged Event Timeline */}
            <div className="mt-6">
              <h3 className="text-xs font-medium text-slate-600 dark:text-[#A3B1C2]">
                Edit & paste timeline
              </h3>
              {activeCandidate.telemetry.flaggedEvents.length === 0 ? (
                <p className="mt-2 rounded-xl border border-dashed border-slate-300 px-4 py-3 text-xs text-slate-500 dark:border-white/15 dark:text-[#8896AA]">
                  No flagged paste bursts recorded during this submission
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {activeCandidate.telemetry.flaggedEvents.map((ev) => (
                    <li
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/12 dark:text-amber-100"
                    >
                      <span className="font-medium">{ev.reason}</span>
                      <span className="font-mono-tabular text-[11px] opacity-80">
                        {ev.chars} chars
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Redacted Viva Transcript Summary */}
            <div className="mt-6">
              <h3 className="text-xs font-medium text-slate-600 dark:text-[#A3B1C2]">
                Redacted viva summary · {activeCandidate.defenseRating}
              </h3>
              <p className="mt-2 rounded-xl border border-slate-900/[0.07] bg-slate-50 p-4 text-sm leading-relaxed text-slate-700 dark:border-white/[0.07] dark:bg-[#0E1520] dark:text-[#A3B1C2]">
                {activeCandidate.vivaSummary}
              </p>
              <p className="mt-2 text-xs text-slate-500 dark:text-[#8896AA]">
                Reviewer note: {activeCandidate.reviewerDecision.note}
              </p>
            </div>

            {/* Human Reviewer Controls */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-900/[0.07] pt-5 dark:border-white/[0.07]">
              <p className="text-xs text-slate-500 dark:text-[#8896AA]">
                Human reviewer override (local demo state)
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDecision(activeCandidate.id, 'cleared')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3.5 text-xs font-medium text-sky-900 transition-colors hover:bg-sky-100 dark:border-sky-500/35 dark:bg-sky-500/15 dark:text-sky-200 dark:hover:bg-sky-500/25"
                >
                  <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>Clear flag</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDecision(activeCandidate.id, 'flagged')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 text-xs font-medium text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
                >
                  <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>Uphold flag</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDecision(activeCandidate.id, 'verified')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#052E16] dark:bg-[#10B981] dark:text-[#042F2E] dark:hover:bg-[#34D399]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>Mark verified</span>
                </button>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
