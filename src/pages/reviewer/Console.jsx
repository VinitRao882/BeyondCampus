import { useEffect, useState } from 'react';
import { ShieldCheck, AlertTriangle, CheckCircle2 } from 'lucide-react';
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
      value: String(candidates.length).padStart(2, '0'),
      delta: 'Active cohort',
      tone: 'text-[#64748B] dark:text-[#8A8A93]',
    },
    {
      label: 'Verified clean',
      value: String(verifiedCount).padStart(2, '0'),
      delta: 'No integrity flags',
      tone: 'text-[#059669] dark:text-[#10B981]',
    },
    {
      label: 'Cleared live',
      value: String(clearedCount).padStart(2, '0'),
      delta: 'Human approved',
      tone: 'text-[#0284C7] dark:text-[#38BDF8]',
    },
    {
      label: 'Active flags',
      value: String(flaggedCount).padStart(2, '0'),
      delta: `Cutoff ${cutoff}`,
      tone: flaggedCount > 0 ? 'text-[#D97706] dark:text-[#F59E0B]' : 'text-[#64748B] dark:text-[#8A8A93]',
    },
  ];

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#18181B] dark:text-[#F4F4F5]">
            Reviewer Console
          </h1>
          <p className="mt-1 text-xs text-[#64748B] dark:text-[#8A8A93]">
            Audit edit/paste telemetry and redacted viva summaries before issuing clearance decisions
          </p>
        </div>
        <span className="font-mono-tabular rounded-full border border-[#E4E4E7] bg-white px-3 py-1 text-[11px] text-[#64748B] dark:border-[#222226] dark:bg-[#141417] dark:text-[#8A8A93]">
          Cutoff {cutoff}
        </span>
      </div>

      {/* Compact Metric Row */}
      <section className="bc-enter mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="bc-dash-card rounded-xl p-5 transition-colors duration-150"
          >
            <p className="text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">{k.label}</p>
            <p className="font-display tabular-nums mt-2 text-[32px] font-semibold leading-none tracking-[-0.03em] text-[#09090B] dark:text-[#FAFAFA]">
              {k.value}
            </p>
            <p className={`font-mono-tabular mt-2.5 text-[11px] font-medium ${k.tone}`}>{k.delta}</p>
          </div>
        ))}
      </section>

      <div className="bc-enter bc-delay-1 mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Queue */}
        <section className="rounded-xl border border-[#E4E4E7] bg-white p-5 lg:col-span-4 dark:border-[#222226] dark:bg-[#141417]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
              Review queue
            </h2>
            <span className="font-mono-tabular text-[11px] text-[#64748B] dark:text-[#8A8A93]">
              {String(candidates.length).padStart(2, '0')}
            </span>
          </div>

          <ul className="mt-4 space-y-2">
            {candidates.map((c) => {
              const status = decisions[c.id] || c.evidenceStatus;
              const isSelected = activeCandidate?.id === c.id;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full rounded-lg border p-3.5 text-left transition-colors ${
                      isSelected
                        ? 'border-[#18181B]/30 bg-[#EFEFF1] dark:border-[#32323A] dark:bg-[#1A1A1F]'
                        : 'border-[#E4E4E7] bg-[#F6F6F7] hover:bg-[#EFEFF1]/70 dark:border-[#222226] dark:bg-[#111113] dark:hover:bg-[#1A1A1F]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-[14px] font-semibold tracking-[-0.015em] text-[#18181B] dark:text-[#F4F4F5]">
                        {c.id}
                      </span>
                      <EvidenceBadge status={status} />
                    </div>
                    <p className="font-mono-tabular mt-1.5 text-[12px] text-[#64748B] dark:text-[#A1A1AA]">
                      {c.testsPassed}/{c.testsTotal} tests · {c.rubricScore}/100 · max paste {c.telemetry.maxPasteLength}c
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Detail */}
        {activeCandidate && (
          <section className="rounded-xl border border-[#E4E4E7] bg-white p-6 lg:col-span-8 dark:border-[#222226] dark:bg-[#141417]">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E4E7] pb-4 dark:border-[#222226]">
              <div className="flex items-center gap-3.5">
                <ScoreRing
                  score={activeCandidate.rubricScore}
                  max={100}
                  size={60}
                  strokeWidth={5}
                  tone={
                    activeCandidate.rubricScore >= cutoff
                      ? 'emerald'
                      : activeStatus === 'cleared'
                      ? 'sky'
                      : activeStatus === 'flagged'
                      ? 'amber'
                      : 'rose'
                  }
                />
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-mono-tabular text-lg font-medium text-[#18181B] dark:text-[#F4F4F5]">
                      {activeCandidate.id}
                    </h2>
                    <span className="text-xs text-[#64748B] dark:text-[#8A8A93]">
                      {activeCandidate.label}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-[#8A8A93]">
                    Identity sealed until Reveal Gate
                  </p>
                </div>
              </div>
              <EvidenceBadge status={activeStatus} />
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] p-3.5 dark:border-[#222226] dark:bg-[#111113]">
                <span className="block text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                  Keystrokes
                </span>
                <span className="font-mono-tabular mt-1 block text-xl font-medium text-[#18181B] dark:text-[#F4F4F5]">
                  {activeCandidate.telemetry.keystrokesTotal}
                </span>
              </div>
              <div className="rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] p-3.5 dark:border-[#222226] dark:bg-[#111113]">
                <span className="block text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                  Max paste
                </span>
                <span
                  className={`font-mono-tabular mt-1 block text-xl font-medium ${
                    activeCandidate.telemetry.maxPasteLength > 40
                      ? 'text-[#D97706] dark:text-[#F59E0B]'
                      : 'text-[#18181B] dark:text-[#F4F4F5]'
                  }`}
                >
                  {activeCandidate.telemetry.maxPasteLength}c
                </span>
              </div>
              <div className="rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] p-3.5 dark:border-[#222226] dark:bg-[#111113]">
                <span className="block text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                  Tab switches
                </span>
                <span className="font-mono-tabular mt-1 block text-xl font-medium text-[#18181B] dark:text-[#F4F4F5]">
                  {String(activeCandidate.telemetry.tabSwitches).padStart(2, '0')}
                </span>
              </div>
            </div>

            <div className="mt-5">
              <h3 className="text-xs font-medium text-[#64748B] dark:text-[#8A8A93]">
                Flagged events
              </h3>
              {activeCandidate.telemetry.flaggedEvents.length === 0 ? (
                <p className="mt-2 rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] px-3.5 py-2.5 text-xs text-[#64748B] dark:border-[#222226] dark:bg-[#111113] dark:text-[#8A8A93]">
                  No flagged paste bursts recorded
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {activeCandidate.telemetry.flaggedEvents.map((ev) => (
                    <li
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#D97706]/30 bg-[#D97706]/10 px-3.5 py-2.5 text-xs text-[#B45309] dark:border-[#F59E0B]/30 dark:bg-[#F59E0B]/10 dark:text-[#FBBF24]"
                    >
                      <span>{ev.reason}</span>
                      <span className="font-mono-tabular">{ev.chars} chars</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-5">
              <h3 className="text-xs font-medium text-[#64748B] dark:text-[#8A8A93]">
                Redacted viva summary · {activeCandidate.defenseRating}
              </h3>
              <p className="mt-2 rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] p-3.5 text-[13px] leading-relaxed text-[#18181B] dark:border-[#222226] dark:bg-[#111113] dark:text-[#E4E4E7]">
                {activeCandidate.vivaSummary}
              </p>
              <p className="mt-2 text-xs text-[#64748B] dark:text-[#8A8A93]">
                Reviewer note: {activeCandidate.reviewerDecision.note}
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E4E7] pt-4 dark:border-[#222226]">
              <span className="text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                Human override (local state)
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDecision(activeCandidate.id, 'cleared')}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#0284C7]/30 bg-[#0284C7]/10 px-3 text-xs font-medium text-[#0369A1] hover:bg-[#0284C7]/15 dark:border-[#38BDF8]/30 dark:bg-[#38BDF8]/10 dark:text-[#7DD3FC]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>Clear flag</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDecision(activeCandidate.id, 'flagged')}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#D97706]/30 bg-[#D97706]/10 px-3 text-xs font-medium text-[#B45309] hover:bg-[#D97706]/15 dark:border-[#F59E0B]/30 dark:bg-[#F59E0B]/10 dark:text-[#FBBF24]"
                >
                  <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>Uphold flag</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDecision(activeCandidate.id, 'verified')}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#059669] px-3 text-xs font-medium text-white hover:bg-[#047857] dark:bg-[#10B981] dark:text-[#0A0A0B]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>Verify</span>
                </button>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
