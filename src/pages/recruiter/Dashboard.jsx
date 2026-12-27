import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search, Lock } from 'lucide-react';
import { fetchCandidates, fetchShortlistCutoff } from '../../services/api';
import EvidenceBadge from '../../components/EvidenceBadge';
import CurveChart from '../../components/CurveChart';

export default function Dashboard() {
  const [candidates, setCandidates] = useState([]);
  const [cutoff, setCutoff] = useState(75);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    fetchCandidates().then(setCandidates);
    fetchShortlistCutoff().then(setCutoff);
  }, []);

  const filtered = useMemo(() => {
    return candidates
      .filter((c) => {
        if (filter === 'shortlisted') return c.shortlisted;
        if (filter === 'verified') return c.evidenceStatus === 'verified';
        if (filter === 'cleared') return c.evidenceStatus === 'cleared';
        return true;
      })
      .filter((c) => {
        const q = query.trim().toLowerCase();
        if (!q) return true;
        return (
          c.id.toLowerCase().includes(q) ||
          c.label.toLowerCase().includes(q) ||
          c.defenseRating.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.blindRank - b.blindRank);
  }, [candidates, filter, query]);

  const shortlistedCount = candidates.filter((c) => c.shortlisted).length;
  const testsSum = candidates.reduce((acc, c) => acc + c.testsPassed, 0);
  const testsCap = candidates.reduce((acc, c) => acc + c.testsTotal, 0);
  const avgScore = candidates.length
    ? Math.round(candidates.reduce((acc, c) => acc + c.rubricScore, 0) / candidates.length)
    : 0;

  const kpis = [
    {
      label: 'Tests passed',
      value: `${String(testsSum).padStart(2, '0')}/${testsCap || 15}`,
      delta: 'Cohort total',
      tone: 'text-[#047857] dark:text-[#34D399]',
      accentBar: 'bg-[#059669] dark:bg-[#10B981]',
      pct: testsCap ? (testsSum / testsCap) * 100 : 0,
    },
    {
      label: 'Avg rubric score',
      value: String(avgScore),
      delta: `Cutoff ${cutoff}`,
      tone: 'text-[#3F3F46] dark:text-[#C4C4CE]',
      accentBar: 'bg-[#18181B] dark:bg-[#F4F4F5]',
      pct: avgScore,
    },
    {
      label: 'Integrity flags',
      value: '01',
      delta: 'Cleared live',
      tone: 'text-[#0369A1] dark:text-[#38BDF8]',
      accentBar: 'bg-[#0284C7] dark:bg-[#38BDF8]',
      pct: 33,
    },
    {
      label: 'Shortlisted',
      value: String(shortlistedCount).padStart(2, '0'),
      delta: 'Blind rank #1 BC-101',
      tone: 'text-[#047857] dark:text-[#34D399]',
      accentBar: 'bg-[#059669] dark:bg-[#10B981]',
      pct: candidates.length ? (shortlistedCount / candidates.length) * 100 : 0,
    },
  ];

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Header with mixed modular typography: Space Grotesk + Newsreader */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="font-mono-tabular inline-flex items-center gap-1.5 rounded border border-[#C8CDD5] bg-white px-2 py-0.5 text-[10px] font-semibold tracking-[0.06em] text-[#3F3F46] uppercase dark:border-[#303038] dark:bg-[#17171C] dark:text-[#C4C4CE]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#059669] dark:bg-[#10B981]" aria-hidden="true" />
            Blind mode active
          </span>
          <h1 className="font-display mt-2.5 text-[28px] font-semibold leading-tight tracking-[-0.03em] text-[#09090B] sm:text-[32px] dark:text-[#FAFAFA]">
            Blind Shortlist
          </h1>
          <p className="font-serif-note mt-1 text-[15px] text-[#3F3F46] dark:text-[#C4C4CE]">
            College names and tiers stay isolated behind the Reveal Gate until blind scores lock.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/recruiter/comparison"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#09090B] px-4 text-xs font-medium text-white transition-colors hover:bg-[#27272A] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-white"
          >
            <span>3-Candidate Demo</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
          <Link
            to="/recruiter/reveal"
            className="bc-dash-card inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-medium text-[#09090B] transition-colors hover:bg-[#F3F4F6] dark:text-[#FAFAFA] dark:hover:bg-[#202028]"
          >
            <Lock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Reveal Gate</span>
          </Link>
        </div>
      </div>

      {/* High-Contrast KPI Row with Space Grotesk Display Figures + Mono Deltas */}
      <section className="bc-enter mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="bc-dash-card rounded-xl p-5 transition-colors duration-150"
          >
            <p className="text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">
              {k.label}
            </p>
            <p className="font-display tabular-nums mt-2 text-[32px] font-semibold leading-none tracking-[-0.03em] text-[#09090B] dark:text-[#FAFAFA]">
              {k.value}
            </p>
            <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7EB] dark:bg-[#26262F]">
              <div
                className={`h-full rounded-full ${k.accentBar}`}
                style={{ width: `${Math.max(8, Math.min(100, k.pct))}%` }}
              />
            </div>
            <p className={`font-mono-tabular mt-2.5 text-[11px] font-medium ${k.tone}`}>
              {k.delta}
            </p>
          </div>
        ))}
      </section>

      {/* Main Pipeline Table + Score Trajectories Card */}
      <div className="bc-enter bc-delay-1 mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="bc-dash-card overflow-hidden rounded-xl transition-colors duration-150 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D4D8DF] bg-[#F8F9FA] px-5 py-3.5 dark:border-[#2C2C34] dark:bg-[#101014]">
            <div>
              <h2 className="font-display text-[15px] font-semibold tracking-[-0.015em] text-[#09090B] dark:text-[#FAFAFA]">
                Blind pipeline
              </h2>
              <p className="font-mono-tabular text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                {filtered.length} of {candidates.length} entries
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#52525B] dark:text-[#A1A1AA]"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search ID"
                  aria-label="Search candidates"
                  className="h-8 w-36 rounded-md border border-[#C8CDD5] bg-white pl-8 pr-2 text-xs text-[#09090B] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#059669]/35 sm:w-44 dark:border-[#303038] dark:bg-[#0D0D11] dark:text-[#FAFAFA] dark:placeholder:text-[#8A8A93]"
                />
              </div>

              <div className="inline-flex h-8 items-center rounded-md border border-[#C8CDD5] bg-[#EAECEF] p-0.5 dark:border-[#303038] dark:bg-[#0D0D11]">
                {['all', 'shortlisted', 'verified', 'cleared'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setFilter(opt)}
                    className={`h-full rounded px-2.5 text-[11px] font-medium capitalize transition-colors ${
                      filter === opt
                        ? 'bg-white text-[#09090B] shadow-xs dark:bg-[#22222A] dark:text-[#FAFAFA]'
                        : 'text-[#52525B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-[#C8CDD5] bg-[#F1F3F5] font-mono-tabular text-[11px] font-semibold text-[#3F3F46] dark:border-[#2C2C34] dark:bg-[#121217] dark:text-[#A1A1AA]">
                <tr>
                  <th className="px-5 py-3">Rank</th>
                  <th className="px-5 py-3">Blind ID</th>
                  <th className="px-5 py-3">Tests</th>
                  <th className="px-5 py-3">Rubric</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D8DF] dark:divide-[#26262F]">
                {filtered.map((c) => {
                  const barColor = c.shortlisted
                    ? 'bg-[#059669] dark:bg-[#10B981]'
                    : c.evidenceStatus === 'cleared'
                    ? 'bg-[#0284C7] dark:bg-[#38BDF8]'
                    : 'bg-[#E11D48] dark:bg-[#F43F5E]';

                  return (
                    <tr
                      key={c.id}
                      className="transition-colors hover:bg-[#F3F4F6] dark:hover:bg-[#1F1F27]"
                    >
                      <td className="font-mono-tabular px-5 py-3.5 text-xs font-medium text-[#3F3F46] dark:text-[#C4C4CE]">
                        #{String(c.blindRank).padStart(2, '0')}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="font-mono-tabular block text-[13px] font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                          {c.id}
                        </span>
                        <span className="font-serif-note text-[12px] text-[#52525B] dark:text-[#A1A1AA]">
                          {c.label}
                        </span>
                      </td>
                      <td className="font-mono-tabular px-5 py-3.5 text-xs font-medium text-[#09090B] dark:text-[#FAFAFA]">
                        {c.testsPassed}/{c.testsTotal}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span className="font-display tabular-nums w-8 text-sm font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                            {c.rubricScore}
                          </span>
                          <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-[#E5E7EB] sm:block dark:bg-[#2A2A34]">
                            <div
                              className={`h-full rounded-full ${barColor}`}
                              style={{ width: `${c.rubricScore}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <EvidenceBadge status={c.evidenceStatus} />
                      </td>
                      <td
                        className={`px-5 py-3.5 text-xs font-semibold ${
                          c.shortlisted
                            ? 'text-[#047857] dark:text-[#34D399]'
                            : 'text-[#3F3F46] dark:text-[#C4C4CE]'
                        }`}
                      >
                        {c.blindShortlist}
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-8 text-center text-xs text-[#52525B] dark:text-[#A1A1AA]"
                    >
                      No candidates match filter
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="bc-dash-card flex flex-col rounded-xl p-5 transition-colors duration-150 lg:col-span-4">
          <h2 className="font-display text-[15px] font-semibold tracking-[-0.015em] text-[#09090B] dark:text-[#FAFAFA]">
            Score trajectories
          </h2>
          <p className="font-serif-note mt-1 text-[13px] text-[#52525B] dark:text-[#A1A1AA]">
            Stage-by-stage progression against the blind cutoff.
          </p>
          <div className="mt-4 rounded-lg border border-[#D4D8DF] bg-[#F8F9FA] p-3.5 dark:border-[#2C2C34] dark:bg-[#0F0F13]">
            <CurveChart />
          </div>
          <p className="font-mono-tabular mt-auto border-t border-[#D4D8DF] pt-3.5 text-[11px] text-[#52525B] dark:border-[#2C2C34] dark:text-[#A1A1AA]">
            Peak delta: <span className="font-semibold text-[#047857] dark:text-[#34D399]">+48 pts</span> (BC-101 vs résumé #1)
          </p>
        </aside>
      </div>
    </div>
  );
}
