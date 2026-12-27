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
          <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">Résumé Baseline vs. Blind Shortlist</h1>
          <p className="mt-1 text-xs text-[#464646] dark:text-[#8f8f8f]">3 synthetic candidates compared side-by-side before college tier reveal</p>
        </div>
        <Link to="/recruiter/reveal" className="lg-pill-dark inline-flex h-9 items-center gap-1.5 px-4 text-xs font-semibold">
          <Lock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          <span>Open Reveal Gate</span>
        </Link>
      </div>

      <section className="bc-enter mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        {ordered.map((c) => {
          const isBelowCutoff = c.rubricScore < cutoff;
          const barClass = c.shortlisted ? 'bg-[#000000] dark:bg-[#e4e4e4]' : c.evidenceStatus === 'cleared' ? 'bg-[#575757] dark:bg-[#9a9a9a]' : 'bg-[#8f8f8f] dark:bg-[#464646]';
          const statusKey = c.shortlisted ? 'verified' : c.evidenceStatus === 'cleared' ? 'cleared' : 'failed';

          return (
            <article key={c.id} className="bc-dash-card flex flex-col rounded-xl p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono-tabular text-[11px] text-[#575757] dark:text-[#7a7a7a]">Rank #{String(c.blindRank).padStart(2, '0')}</span>
                  <h2 className="font-display mt-0.5 text-lg font-semibold text-[#000000] dark:text-[#e4e4e4]">{c.id}</h2>
                </div>
                <EvidenceBadge status={statusKey} label={c.shortlisted ? 'Verified #1' : c.evidenceStatus === 'cleared' ? 'Human cleared' : 'Below cutoff'} />
              </div>

              <div className="mt-5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display tabular-nums text-[34px] font-semibold leading-none tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">{c.rubricScore}</span>
                  <span className="font-mono-tabular text-xs text-[#575757] dark:text-[#7a7a7a]">/ 100 · {c.testsPassed}/{c.testsTotal} tests</span>
                </div>
                <div className="relative mt-3 h-1.5 w-full rounded-full bg-[#bcbcbc] dark:bg-[#232323]">
                  <div className={`h-full rounded-full ${barClass}`} style={{ width: `${c.rubricScore}%` }} />
                  <span aria-hidden="true" className="absolute -top-0.5 left-3/4 h-2.5 w-px bg-[#464646] dark:bg-[#7a7a7a]" />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#575757] dark:text-[#7a7a7a]">
                  <span>{c.defenseRating}</span>
                  <span className="font-mono-tabular">{isBelowCutoff ? `${c.rubricScore - cutoff} vs cutoff` : `+${c.rubricScore - cutoff} vs cutoff`}</span>
                </div>
              </div>

              <div className="lg-well mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg p-3">
                <div className="min-w-0">
                  <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">Résumé</span>
                  <span className="block truncate text-xs font-medium text-[#343434] dark:text-[#a7a7a7]">{c.resumeBaseline}</span>
                </div>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#696969]" strokeWidth={1.5} aria-hidden="true" />
                <div className="min-w-0 text-right">
                  <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">Blind</span>
                  <span className="block truncate text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">{c.blindShortlist}</span>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#bcbcbc] pt-3 font-mono-tabular text-[11px] text-[#575757] dark:border-[#232323] dark:text-[#7a7a7a]">
                <span>Pastes: {c.telemetry.pasteBursts}</span>
                <span>Max: {c.telemetry.maxPasteLength}c</span>
                <span>Tabs: {c.telemetry.tabSwitches}</span>
              </div>
            </article>
          );
        })}
      </section>

      <section className="bc-enter bc-delay-1 lg-card mt-4 overflow-hidden rounded-xl">
        <div className="border-b border-[#bcbcbc] px-5 py-3.5 dark:border-[#232323]">
          <h2 className="font-display text-[13px] font-semibold text-[#000000] dark:text-[#e4e4e4]">Comparison matrix</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-[#bcbcbc] bg-[#e1e1e1]/70 font-mono-tabular text-[11px] font-semibold text-[#343434] dark:border-[#232323] dark:bg-[#0b0b0b] dark:text-[#8f8f8f]">
              <tr>
                <th className="px-5 py-2.5">Candidate</th>
                <th className="px-5 py-2.5">Evidence</th>
                <th className="px-5 py-2.5">Flags</th>
                <th className="px-5 py-2.5">Status</th>
                <th className="px-5 py-2.5">Résumé baseline</th>
                <th className="px-5 py-2.5">Blind shortlist</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#bcbcbc] dark:divide-[#232323]">
              {candidates.map((c) => (
                <tr key={c.id} className="hover:bg-[#e1e1e1]/40 dark:hover:bg-[#151515]">
                  <td className="px-5 py-3 font-medium text-[#000000] dark:text-[#e4e4e4]">
                    {c.label} <span className="font-mono-tabular text-xs text-[#575757] dark:text-[#7a7a7a]">({c.id})</span>
                  </td>
                  <td className="px-5 py-3 text-xs text-[#464646] dark:text-[#8f8f8f]">
                    <span className="font-mono-tabular text-[#000000] dark:text-[#e4e4e4]">{c.testsPassed}/{c.testsTotal}</span> · {c.defenseRating}
                  </td>
                  <td className="font-mono-tabular px-5 py-3 text-xs text-[#464646] dark:text-[#8f8f8f]">{c.telemetry.maxPasteLength > 40 ? `${c.telemetry.maxPasteLength}c` : 'None'}</td>
                  <td className="px-5 py-3"><EvidenceBadge status={c.evidenceStatus} /></td>
                  <td className="px-5 py-3 text-xs text-[#464646] dark:text-[#8f8f8f]">{c.resumeBaseline}</td>
                  <td className="px-5 py-3 text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">{c.blindShortlist}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
