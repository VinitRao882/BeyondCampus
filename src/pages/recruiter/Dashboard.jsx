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
      tone: 'text-[#059669] dark:text-[#10B981]',
    },
    {
      label: 'Avg rubric score',
      value: String(avgScore),
      delta: `Cutoff ${cutoff}`,
      tone: 'text-[#64748B] dark:text-[#8A8A93]',
    },
    {
      label: 'Integrity flags',
      value: '01',
      delta: 'Cleared live',
      tone: 'text-[#0284C7] dark:text-[#38BDF8]',
    },
    {
      label: 'Shortlisted',
      value: String(shortlistedCount).padStart(2, '0'),
      delta: 'Blind rank #1 BC-101',
      tone: 'text-[#059669] dark:text-[#10B981]',
    },
  ];

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#18181B] dark:text-[#F4F4F5]">
            Blind Shortlist
          </h1>
          <p className="mt-1 text-xs text-[#64748B] dark:text-[#8A8A93]">
            College names and tiers stay isolated behind the Reveal Gate until scores lock
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/recruiter/comparison"
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#18181B] px-4 text-xs font-medium text-white hover:bg-[#27272A] dark:bg-[#F4F4F5] dark:text-[#0A0A0B] dark:hover:bg-white"
          >
            <span>3-Candidate Demo</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
          <Link
            to="/recruiter/reveal"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-4 text-xs font-medium text-[#18181B] hover:bg-[#F6F6F7] dark:border-[#222226] dark:bg-[#141417] dark:text-[#F4F4F5] dark:hover:bg-[#1A1A1F]"
          >
            <Lock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Reveal Gate</span>
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <section className="bc-enter mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="rounded-xl border border-[#E4E4E7] bg-white p-5 dark:border-[#222226] dark:bg-[#141417]"
          >
            <p className="text-xs text-[#64748B] dark:text-[#8A8A93]">{k.label}</p>
            <p className="font-mono-tabular mt-2 text-[28px] font-medium leading-none text-[#18181B] dark:text-[#F4F4F5]">
              {k.value}
            </p>
            <p className={`mt-2.5 text-xs ${k.tone}`}>{k.delta}</p>
          </div>
        ))}
      </section>

      {/* Main Curve Card + Pipeline Table */}
      <div className="bc-enter bc-delay-1 mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white lg:col-span-8 dark:border-[#222226] dark:bg-[#141417]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] px-5 py-3.5 dark:border-[#222226]">
            <div>
              <h2 className="text-[13px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
                Blind pipeline
              </h2>
              <p className="font-mono-tabular text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                {filtered.length} of {candidates.length} entries
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B] dark:text-[#8A8A93]"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search ID"
                  aria-label="Search candidates"
                  className="h-7 w-32 rounded-md border border-[#E4E4E7] bg-[#F6F6F7] pl-8 pr-2 text-xs text-[#18181B] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#059669]/30 sm:w-40 dark:border-[#222226] dark:bg-[#111113] dark:text-[#F4F4F5] dark:placeholder:text-[#8A8A93]"
                />
              </div>

              <div className="inline-flex h-7 items-center rounded-md border border-[#E4E4E7] bg-[#F6F6F7] p-0.5 dark:border-[#222226] dark:bg-[#111113]">
                {['all', 'shortlisted', 'verified', 'cleared'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setFilter(opt)}
                    className={`h-full rounded px-2 text-[11px] font-medium capitalize transition-colors ${
                      filter === opt
                        ? 'bg-white text-[#18181B] dark:bg-[#1A1A1F] dark:text-[#F4F4F5]'
                        : 'text-[#64748B] hover:text-[#18181B] dark:text-[#8A8A93] dark:hover:text-[#F4F4F5]'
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
              <thead className="border-b border-[#E4E4E7] bg-[#F6F6F7] text-[11px] font-medium text-[#64748B] dark:border-[#222226] dark:bg-[#111113] dark:text-[#8A8A93]">
                <tr>
                  <th className="px-5 py-2.5">Rank</th>
                  <th className="px-5 py-2.5">Blind ID</th>
                  <th className="px-5 py-2.5">Tests</th>
                  <th className="px-5 py-2.5">Rubric</th>
                  <th className="px-5 py-2.5">Status</th>
                  <th className="px-5 py-2.5">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7] dark:divide-[#222226]">
                {filtered.map((c) => {
                  const barColor = c.shortlisted
                    ? 'bg-[#059669] dark:bg-[#10B981]'
                    : c.evidenceStatus === 'cleared'
                    ? 'bg-[#0284C7] dark:bg-[#38BDF8]'
                    : 'bg-[#E11D48] dark:bg-[#F43F5E]';

                  return (
                    <tr
                      key={c.id}
                      className="transition-colors hover:bg-[#F6F6F7]/70 dark:hover:bg-[#1A1A1F]/40"
                    >
                      <td className="font-mono-tabular px-5 py-3 text-xs text-[#64748B] dark:text-[#8A8A93]">
                        #{String(c.blindRank).padStart(2, '0')}
                      </td>
                      <td className="px-5 py-3">
                        <span className="font-mono-tabular block font-medium text-[#18181B] dark:text-[#F4F4F5]">
                          {c.id}
                        </span>
                        <span className="text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                          {c.label}
                        </span>
                      </td>
                      <td className="font-mono-tabular px-5 py-3 text-xs text-[#18181B] dark:text-[#F4F4F5]">
                        {c.testsPassed}/{c.testsTotal}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tabular w-9 text-xs text-[#18181B] dark:text-[#F4F4F5]">
                            {c.rubricScore}
                          </span>
                          <div className="hidden h-1 w-16 overflow-hidden rounded-full bg-[#EFEFF1] sm:block dark:bg-[#222226]">
                            <div
                              className={`h-full rounded-full ${barColor}`}
                              style={{ width: `${c.rubricScore}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <EvidenceBadge status={c.evidenceStatus} />
                      </td>
                      <td
                        className={`px-5 py-3 text-xs font-medium ${
                          c.shortlisted
                            ? 'text-[#059669] dark:text-[#10B981]'
                            : 'text-[#64748B] dark:text-[#8A8A93]'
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
                      className="px-5 py-8 text-center text-xs text-[#64748B] dark:text-[#8A8A93]"
                    >
                      No candidates match filter
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="rounded-xl border border-[#E4E4E7] bg-white p-5 lg:col-span-4 dark:border-[#222226] dark:bg-[#141417]">
          <h2 className="text-[13px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
            Score trajectories
          </h2>
          <p className="mt-1 text-xs text-[#64748B] dark:text-[#8A8A93]">
            Progress by stage vs. blind cutoff
          </p>
          <div className="mt-4">
            <CurveChart />
          </div>
        </aside>
      </div>
    </div>
  );
}
