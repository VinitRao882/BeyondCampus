import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Lock } from 'lucide-react';
import { fetchCandidates, fetchShortlistCutoff } from '../../services/api';
import EvidenceBadge from '../../components/EvidenceBadge';

export default function Comparison() {
  const [candidates, setCandidates] = useState([]);
  const [cutoff, setCutoff] = useState(75);

  useEffect(() => {
    fetchCandidates().then(setCandidates);
    fetchShortlistCutoff().then(setCutoff);
  }, []);

  const ordered = [...candidates].sort((a, b) => a.blindRank - b.blindRank);

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#18181B] dark:text-[#F4F4F5]">
            Résumé Baseline vs. Blind Shortlist
          </h1>
          <p className="mt-1 text-xs text-[#64748B] dark:text-[#8A8A93]">
            3 synthetic candidates compared side-by-side before college tier reveal
          </p>
        </div>

        <Link
          to="/recruiter/reveal"
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#18181B] px-4 text-xs font-medium text-white hover:bg-[#27272A] dark:bg-[#F4F4F5] dark:text-[#0A0A0B] dark:hover:bg-white"
        >
          <Lock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          <span>Open Reveal Gate</span>
        </Link>
      </div>

      {/* Crisp 3-Candidate Cards */}
      <section className="bc-enter mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        {ordered.map((c) => {
          const isBelowCutoff = c.rubricScore < cutoff;
          const barClass = c.shortlisted
            ? 'bg-[#059669] dark:bg-[#10B981]'
            : c.evidenceStatus === 'cleared'
            ? 'bg-[#0284C7] dark:bg-[#38BDF8]'
            : 'bg-[#E11D48] dark:bg-[#F43F5E]';
          const statusKey = c.shortlisted
            ? 'verified'
            : c.evidenceStatus === 'cleared'
            ? 'cleared'
            : 'failed';

          return (
            <article
              key={c.id}
              className="flex flex-col rounded-xl border border-[#E4E4E7] bg-white p-5 dark:border-[#222226] dark:bg-[#141417]"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono-tabular text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                    Rank #{String(c.blindRank).padStart(2, '0')}
                  </span>
                  <h2 className="font-mono-tabular mt-0.5 text-lg font-medium text-[#18181B] dark:text-[#F4F4F5]">
                    {c.id}
                  </h2>
                </div>
                <EvidenceBadge
                  status={statusKey}
                  label={
                    c.shortlisted
                      ? 'Verified #1'
                      : c.evidenceStatus === 'cleared'
                      ? 'Human cleared'
                      : 'Below cutoff'
                  }
                />
              </div>

              <div className="mt-5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono-tabular text-[32px] font-medium leading-none tracking-[-0.02em] text-[#18181B] dark:text-[#F4F4F5]">
                    {c.rubricScore}
                  </span>
                  <span className="font-mono-tabular text-xs text-[#64748B] dark:text-[#8A8A93]">
                    / 100 · {c.testsPassed}/{c.testsTotal} tests
                  </span>
                </div>

                <div className="relative mt-3 h-1.5 w-full rounded-full bg-[#EFEFF1] dark:bg-[#222226]">
                  <div
                    className={`h-full rounded-full ${barClass}`}
                    style={{ width: `${c.rubricScore}%` }}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 left-3/4 h-2.5 w-px bg-[#64748B] dark:bg-[#8A8A93]"
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                  <span>{c.defenseRating}</span>
                  <span className="font-mono-tabular">
                    {isBelowCutoff ? `${c.rubricScore - cutoff} vs cutoff` : `+${c.rubricScore - cutoff} vs cutoff`}
                  </span>
                </div>
              </div>

              {/* Outcome Delta */}
              <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] p-3 dark:border-[#222226] dark:bg-[#111113]">
                <div className="min-w-0">
                  <span className="block text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                    Résumé
                  </span>
                  <span className="block truncate text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]">
                    {c.resumeBaseline}
                  </span>
                </div>
                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0 text-[#64748B] dark:text-[#8A8A93]"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <div className="min-w-0 text-right">
                  <span className="block text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                    Blind
                  </span>
                  <span
                    className={`block truncate text-xs font-medium ${
                      c.shortlisted
                        ? 'text-[#059669] dark:text-[#10B981]'
                        : 'text-[#18181B] dark:text-[#F4F4F5]'
                    }`}
                  >
                    {c.blindShortlist}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#E4E4E7] pt-3 font-mono-tabular text-[11px] text-[#64748B] dark:border-[#222226] dark:text-[#8A8A93]">
                <span>Pastes: {c.telemetry.pasteBursts}</span>
                <span>Max: {c.telemetry.maxPasteLength}c</span>
                <span>Tabs: {c.telemetry.tabSwitches}</span>
              </div>
            </article>
          );
        })}
      </section>

      {/* Hairline Comparison Matrix */}
      <section className="bc-enter bc-delay-1 mt-4 overflow-hidden rounded-xl border border-[#E4E4E7] bg-white dark:border-[#222226] dark:bg-[#141417]">
        <div className="border-b border-[#E4E4E7] px-5 py-3.5 dark:border-[#222226]">
          <h2 className="text-[13px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
            Comparison matrix
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-[#E4E4E7] bg-[#F6F6F7] text-[11px] font-medium text-[#64748B] dark:border-[#222226] dark:bg-[#111113] dark:text-[#8A8A93]">
              <tr>
                <th className="px-5 py-2.5">Candidate</th>
                <th className="px-5 py-2.5">Evidence</th>
                <th className="px-5 py-2.5">Flags</th>
                <th className="px-5 py-2.5">Status</th>
                <th className="px-5 py-2.5">Résumé baseline</th>
                <th className="px-5 py-2.5">Blind shortlist</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7] dark:divide-[#222226]">
              {candidates.map((c) => (
                <tr key={c.id} className="hover:bg-[#F6F6F7]/70 dark:hover:bg-[#1A1A1F]/40">
                  <td className="px-5 py-3 font-medium text-[#18181B] dark:text-[#F4F4F5]">
                    {c.label}{' '}
                    <span className="font-mono-tabular text-xs text-[#64748B] dark:text-[#8A8A93]">
                      ({c.id})
                    </span>
                  </td>
                  <td className="px-5 py-3 text-xs text-[#64748B] dark:text-[#8A8A93]">
                    <span className="font-mono-tabular text-[#18181B] dark:text-[#F4F4F5]">
                      {c.testsPassed}/{c.testsTotal}
                    </span>{' '}
                    · {c.defenseRating}
                  </td>
                  <td className="font-mono-tabular px-5 py-3 text-xs text-[#64748B] dark:text-[#8A8A93]">
                    {c.telemetry.maxPasteLength > 40 ? `${c.telemetry.maxPasteLength}c` : 'None'}
                  </td>
                  <td className="px-5 py-3">
                    <EvidenceBadge status={c.evidenceStatus} />
                  </td>
                  <td className="px-5 py-3 text-xs text-[#64748B] dark:text-[#8A8A93]">
                    {c.resumeBaseline}
                  </td>
                  <td
                    className={`px-5 py-3 text-xs font-medium ${
                      c.shortlisted
                        ? 'text-[#059669] dark:text-[#10B981]'
                        : 'text-[#18181B] dark:text-[#F4F4F5]'
                    }`}
                  >
                    {c.blindShortlist}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
