import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  ArrowRight,
  EyeOff,
  CheckCircle2,
  ShieldCheck,
  Search,
  Lock,
} from 'lucide-react';
import { fetchCandidates, fetchShortlistCutoff } from '../../services/api';
import EvidenceBadge from '../../components/EvidenceBadge';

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
        if (filter === 'verified') return c.evidenceStatus === 'verified';
        if (filter === 'cleared') return c.evidenceStatus === 'cleared';
        if (filter === 'shortlisted') return c.shortlisted;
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

  const ranked = useMemo(
    () => [...candidates].sort((a, b) => a.blindRank - b.blindRank),
    [candidates]
  );

  const shortlistedCount = candidates.filter((c) => c.shortlisted).length;
  const verifiedCount = candidates.filter(
    (c) => c.evidenceStatus === 'verified'
  ).length;

  const kpis = [
    {
      label: 'Total candidates',
      value: candidates.length,
      pct: candidates.length ? 100 : 0,
      Icon: Users,
    },
    {
      label: 'Verified clean',
      value: verifiedCount,
      pct: candidates.length ? (verifiedCount / candidates.length) * 100 : 0,
      Icon: CheckCircle2,
    },
    {
      label: `Passed cutoff (≥${cutoff})`,
      value: shortlistedCount,
      pct: candidates.length ? (shortlistedCount / candidates.length) * 100 : 0,
      Icon: ShieldCheck,
    },
    {
      label: 'Identities hidden',
      value: candidates.length,
      pct: candidates.length ? 100 : 0,
      Icon: Lock,
    },
  ];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/12 dark:text-emerald-300">
            <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Blind mode active</span>
          </span>
          <h1 className="mt-2.5 text-2xl font-medium tracking-[-0.02em] text-slate-900 sm:text-3xl dark:text-[#EEF2F6]">
            Recruiter Blind Shortlist
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#A3B1C2]">
            Candidates are ranked purely by hidden unit tests, process telemetry, and live defense scores
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/recruiter/comparison"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 text-xs font-medium text-white transition-colors hover:bg-[#052E16] dark:bg-[#10B981] dark:text-[#042F2E] dark:hover:bg-[#34D399]"
          >
            <span>Demo comparison</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          </Link>
          <Link
            to="/recruiter/reveal"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-900/[0.1] bg-white px-4 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#111926] dark:text-[#EEF2F6] dark:hover:bg-[#192334]"
          >
            <Lock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Reveal Gate</span>
          </Link>
        </div>
      </div>

      {/* KPI Row (Hiring Flow style) */}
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
                style={{ width: `${Math.max(6, pct)}%` }}
              />
            </div>
          </div>
        ))}
      </section>

      {/* Main Content + Right Spotlight Rail (Hiring Flow / Mockteam composition) */}
      <div className="bc-enter bc-delay-1 mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Candidate Pipeline Table */}
        <section className="overflow-hidden rounded-2xl border border-slate-900/[0.08] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-8 dark:border-white/[0.09] dark:bg-[#111926] dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-900/[0.07] px-5 py-4 dark:border-white/[0.08]">
            <div>
              <h2 className="text-[15px] font-medium text-slate-900 dark:text-[#EEF2F6]">
                Blind pipeline
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8896AA]">
                {filtered.length} of {candidates.length} entries shown
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-[#8896AA]"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search ID"
                  aria-label="Search candidates"
                  className="h-8 w-36 rounded-lg border border-slate-900/[0.1] bg-slate-50 pl-8 pr-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#064E3B]/35 sm:w-44 dark:border-white/[0.1] dark:bg-[#0E1520] dark:text-[#EEF2F6] dark:placeholder:text-[#64748B]"
                />
              </div>

              <div className="flex items-center gap-1 rounded-lg border border-slate-900/[0.08] bg-slate-50 p-0.5 dark:border-white/[0.08] dark:bg-[#0E1520]">
                {['all', 'shortlisted', 'verified', 'cleared'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setFilter(opt)}
                    className={`h-7 rounded-md px-2.5 text-[11px] font-medium capitalize transition-colors ${
                      filter === opt
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-[#192334] dark:text-[#EEF2F6]'
                        : 'text-slate-600 hover:text-slate-900 dark:text-[#8896AA] dark:hover:text-[#EEF2F6]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-900/[0.07] bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-white/[0.07] dark:bg-[#0E1520] dark:text-[#8896AA]">
                <tr>
                  <th className="px-5 py-3">Blind ID</th>
                  <th className="px-5 py-3">Tests</th>
                  <th className="px-5 py-3">Rubric score</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Blind decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
                {filtered.map((c) => (
                  <tr
                    key={c.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-white/[0.02]"
                  >
                    <td className="px-5 py-3.5">
                      <span className="font-mono-tabular block font-medium text-slate-900 dark:text-[#EEF2F6]">
                        {c.id}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-[#8896AA]">
                        {c.label}
                      </span>
                    </td>
                    <td className="font-mono-tabular px-5 py-3.5 text-slate-700 dark:text-[#A3B1C2]">
                      {c.testsPassed} / {c.testsTotal}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono-tabular w-14 text-xs font-medium text-slate-900 dark:text-[#EEF2F6]">
                          {c.rubricScore} / 100
                        </span>
                        <div className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-slate-100 sm:block dark:bg-white/10">
                          <div
                            className={`h-full rounded-full ${
                              c.rubricScore >= cutoff
                                ? 'bg-[#059669] dark:bg-[#10B981]'
                                : c.evidenceStatus === 'cleared'
                                ? 'bg-sky-600 dark:bg-sky-400'
                                : 'bg-slate-400 dark:bg-slate-500'
                            }`}
                            style={{ width: `${c.rubricScore}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <EvidenceBadge status={c.evidenceStatus} />
                    </td>
                    <td
                      className={`px-5 py-3.5 text-xs font-medium ${
                        c.shortlisted
                          ? 'text-[#064E3B] dark:text-emerald-300'
                          : 'text-slate-600 dark:text-[#A3B1C2]'
                      }`}
                    >
                      {c.blindShortlist}
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-8 text-center text-xs text-slate-500 dark:text-[#8896AA]"
                    >
                      No candidates match the current filter
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right Spotlight Rail (inspired by Image 1 AI Recommendations & Image 3 Leaderboard) */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-slate-900/[0.08] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/[0.09] dark:bg-[#111926] dark:shadow-none">
            <h2 className="text-[15px] font-medium text-slate-900 dark:text-[#EEF2F6]">
              Blind ranking
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#8896AA]">
              Ordered strictly by work evidence before reveal
            </p>

            <div className="mt-4 space-y-3">
              {ranked.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-slate-900/[0.07] bg-slate-50 p-4 dark:border-white/[0.07] dark:bg-[#0E1520]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-xs font-medium text-slate-900 border border-slate-900/[0.08] dark:border-white/10 dark:bg-[#192334] dark:text-[#EEF2F6]">
                        #{c.blindRank}
                      </span>
                      <div>
                        <p className="font-mono-tabular text-sm font-medium text-slate-900 dark:text-[#EEF2F6]">
                          {c.id}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-[#8896AA]">
                          {c.defenseRating}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-medium text-[#064E3B] dark:text-emerald-300">
                      {c.rubricScore}/100
                    </span>
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-[#A3B1C2]">
                    {c.vivaSummary}
                  </p>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <EvidenceBadge status={c.evidenceStatus} />
                    <Link
                      to="/recruiter/comparison"
                      className="text-xs font-medium text-[#064E3B] hover:underline dark:text-emerald-300"
                    >
                      Compare
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
