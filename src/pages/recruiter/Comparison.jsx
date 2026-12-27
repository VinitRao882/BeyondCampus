import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Lock } from 'lucide-react';
import { fetchCandidates, fetchShortlistCutoff } from '../../services/api';
import EvidenceBadge from '../../components/EvidenceBadge';
import ScoreRing from '../../components/ScoreRing';

export default function Comparison() {
  const [candidates, setCandidates] = useState([]);
  const [cutoff, setCutoff] = useState(75);

  useEffect(() => {
    fetchCandidates().then(setCandidates);
    fetchShortlistCutoff().then(setCutoff);
  }, []);

  const ordered = [...candidates].sort((a, b) => a.blindRank - b.blindRank);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            to="/recruiter/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-[#A3B1C2] dark:hover:text-[#EEF2F6]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Back to Dashboard</span>
          </Link>
          <h1 className="mt-2 text-2xl font-medium tracking-[-0.02em] text-slate-900 sm:text-3xl dark:text-[#EEF2F6]">
            Résumé Baseline vs. Blind Shortlist
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#A3B1C2]">
            Side-by-side outcomes for 3 synthetic candidates — college tier stays hidden behind the Reveal Gate until scores are locked
          </p>
        </div>

        <Link
          to="/recruiter/reveal"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#064E3B] px-5 text-sm font-medium text-white transition-colors hover:bg-[#052E16] dark:bg-[#10B981] dark:text-[#042F2E] dark:hover:bg-[#34D399]"
        >
          <Lock className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          <span>Proceed to Reveal Gate</span>
        </Link>
      </div>

      {/* 3-Candidate Shortlist Cards with circular score rings */}
      <section className="bc-enter mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
        {ordered.map((c) => {
          const ringTone = c.shortlisted
            ? 'emerald'
            : c.evidenceStatus === 'cleared'
            ? 'sky'
            : 'amber';

          return (
            <article
              key={c.id}
              className={`flex flex-col rounded-2xl border bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:bg-[#111926] dark:shadow-none ${
                c.shortlisted
                  ? 'border-emerald-500/40 dark:border-emerald-500/40'
                  : 'border-slate-900/[0.08] dark:border-white/[0.09]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-mono-tabular text-xs text-slate-500 dark:text-[#8896AA]">
                    Blind rank #{c.blindRank}
                  </span>
                  <h2 className="font-mono-tabular mt-0.5 text-xl font-medium text-slate-900 dark:text-[#EEF2F6]">
                    {c.id}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-[#8896AA]">
                    {c.label}
                  </p>
                </div>
                <EvidenceBadge status={c.evidenceStatus} />
              </div>

              <div className="mt-5 flex items-center gap-4">
                <ScoreRing
                  score={c.rubricScore}
                  max={100}
                  size={68}
                  strokeWidth={6}
                  tone={ringTone}
                />
                <div className="min-w-0">
                  <p className="text-xs text-slate-500 dark:text-[#8896AA]">
                    Rubric score (cutoff {cutoff})
                  </p>
                  <div className="mt-2 flex items-center gap-1" aria-label={`${c.testsPassed} of ${c.testsTotal} tests passed`}>
                    {Array.from({ length: c.testsTotal }).map((_, idx) => {
                      const passed = idx < c.testsPassed;
                      return (
                        <span
                          key={idx}
                          className={`inline-flex h-4 w-4 items-center justify-center rounded-[4px] ${
                            passed
                              ? 'bg-[#064E3B] text-white dark:bg-[#10B981] dark:text-[#042F2E]'
                              : 'bg-slate-200 text-transparent dark:bg-white/10'
                          }`}
                        >
                          <Check className="h-2.5 w-2.5" strokeWidth={2.5} aria-hidden="true" />
                        </span>
                      );
                    })}
                    <span className="font-mono-tabular ml-1.5 text-xs text-slate-600 dark:text-[#A3B1C2]">
                      {c.testsPassed}/{c.testsTotal}
                    </span>
                  </div>
                </div>
              </div>

              {/* Side-by-side Outcome Delta */}
              <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl border border-slate-900/[0.07] bg-slate-50 p-3 dark:border-white/[0.07] dark:bg-[#0E1520]">
                <div className="min-w-0">
                  <span className="block text-[11px] text-slate-500 dark:text-[#8896AA]">
                    Résumé baseline
                  </span>
                  <span className="block truncate text-xs font-medium text-slate-700 dark:text-[#A3B1C2]">
                    {c.resumeBaseline}
                  </span>
                </div>
                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-[#8896AA]"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <div className="min-w-0 text-right">
                  <span className="block text-[11px] text-slate-500 dark:text-[#8896AA]">
                    Blind shortlist
                  </span>
                  <span
                    className={`block truncate text-xs font-medium ${
                      c.shortlisted
                        ? 'text-[#064E3B] dark:text-emerald-300'
                        : 'text-slate-900 dark:text-[#EEF2F6]'
                    }`}
                  >
                    {c.blindShortlist}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/[0.07] pt-3 text-xs text-slate-500 dark:border-white/[0.07] dark:text-[#8896AA]">
                <span>{c.defenseRating}</span>
                <span className="font-mono-tabular">
                  {c.telemetry.pasteBursts} paste burst
                  {c.telemetry.pasteBursts === 1 ? '' : 's'} · {c.telemetry.tabSwitches} tab
                </span>
              </div>
            </article>
          );
        })}
      </section>

      {/* Structured Comparison Table */}
      <section className="bc-enter bc-delay-1 mt-6 overflow-hidden rounded-2xl border border-slate-900/[0.08] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/[0.09] dark:bg-[#111926] dark:shadow-none">
        <div className="border-b border-slate-900/[0.07] px-5 py-4 dark:border-white/[0.08]">
          <h2 className="text-[15px] font-medium text-slate-900 dark:text-[#EEF2F6]">
            Evidence summary matrix
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-900/[0.07] bg-slate-50 text-xs font-medium text-slate-600 dark:border-white/[0.07] dark:bg-[#0E1520] dark:text-[#8896AA]">
              <tr>
                <th className="px-5 py-3">Candidate (Blind ID)</th>
                <th className="px-5 py-3">Work evidence</th>
                <th className="px-5 py-3">Telemetry flags</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Résumé baseline</th>
                <th className="px-5 py-3">Blind shortlist</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
              {candidates.map((c) => (
                <tr
                  key={c.id}
                  className="transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                >
                  <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-[#EEF2F6]">
                    {c.label}{' '}
                    <span className="font-mono-tabular text-xs text-slate-500 dark:text-[#8896AA]">
                      ({c.id})
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-slate-700 dark:text-[#A3B1C2]">
                    <span className="font-mono-tabular">
                      {c.testsPassed}/{c.testsTotal}
                    </span>{' '}
                    tests · {c.defenseRating}
                  </td>
                  <td className="font-mono-tabular px-5 py-3.5 text-xs text-slate-600 dark:text-[#A3B1C2]">
                    {c.telemetry.maxPasteLength > 40
                      ? `${c.telemetry.maxPasteLength}c paste`
                      : 'None'}
                  </td>
                  <td className="px-5 py-3.5">
                    <EvidenceBadge status={c.evidenceStatus} />
                  </td>
                  <td className="px-5 py-3.5 text-slate-600 dark:text-[#A3B1C2]">
                    {c.resumeBaseline}
                  </td>
                  <td
                    className={`px-5 py-3.5 font-medium ${
                      c.shortlisted
                        ? 'text-[#064E3B] dark:text-emerald-300'
                        : 'text-slate-700 dark:text-[#A3B1C2]'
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
