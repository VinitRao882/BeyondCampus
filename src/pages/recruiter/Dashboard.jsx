import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Lock,
  Bell,
  EyeOff,
  ArrowRight,
  Calendar,
  SlidersHorizontal,
  ShieldCheck,
} from 'lucide-react';
import { fetchCandidates, fetchShortlistCutoff } from '../../services/api';
import EvidenceBadge from '../../components/EvidenceBadge';
import ScoreRing from '../../components/ScoreRing';
import CurveChart from '../../components/CurveChart';

function MiniRing({ value = 0, max = 100, tone = 'emerald' }) {
  const r = 6.5;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  const strokeClass =
    tone === 'emerald'
      ? 'stroke-[#059669] dark:stroke-[#10B981]'
      : tone === 'sky'
      ? 'stroke-[#0284C7] dark:stroke-[#38BDF8]'
      : 'stroke-[#52525B] dark:stroke-[#A1A1AA]';

  return (
    <svg width="16" height="16" viewBox="0 0 16 16" className="-rotate-90 shrink-0" aria-hidden="true">
      <circle
        cx="8"
        cy="8"
        r={r}
        fill="none"
        strokeWidth="2"
        className="stroke-[#E4E4E7] dark:stroke-[#262626]"
      />
      <circle
        cx="8"
        cy="8"
        r={r}
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        className={strokeClass}
      />
    </svg>
  );
}

export default function Dashboard() {
  const [candidates, setCandidates] = useState([]);
  const [cutoff, setCutoff] = useState(75);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const searchRef = useRef(null);

  useEffect(() => {
    fetchCandidates().then(setCandidates);
    fetchShortlistCutoff().then(setCutoff);
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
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

  const testsSum = candidates.reduce((acc, c) => acc + c.testsPassed, 0);
  const testsCap = candidates.reduce((acc, c) => acc + c.testsTotal, 0) || 15;
  const avgScore = candidates.length
    ? Math.round(candidates.reduce((acc, c) => acc + c.rubricScore, 0) / candidates.length)
    : 0;
  const shortlistedCount = candidates.filter((c) => c.shortlisted).length;
  const clearedCount = candidates.filter((c) => c.evidenceStatus === 'cleared').length;

  const usageRows = [
    {
      label: 'Hidden Tests Passed',
      value: `${testsSum} / ${testsCap}`,
      current: testsSum,
      max: testsCap,
      tone: 'emerald',
    },
    {
      label: 'Avg Rubric Score',
      value: `${avgScore} / 100`,
      current: avgScore,
      max: 100,
      tone: 'neutral',
    },
    {
      label: 'Shortlisted Blindly',
      value: `${shortlistedCount} / ${candidates.length || 3}`,
      current: shortlistedCount,
      max: candidates.length || 3,
      tone: 'sky',
    },
  ];

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Vercel-style Search + Filter Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-[#737373]"
            strokeWidth={1.6}
            aria-hidden="true"
          />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Candidates..."
            aria-label="Search candidates"
            className="lg-input h-10 w-full rounded-lg pl-10 pr-10 text-sm text-[#09090B] placeholder:text-[#71717A] focus:border-[#52525B] focus:outline-none dark:text-[#EDEDED] dark:placeholder:text-[#737373] dark:focus:border-[#525252]"
          />
          <kbd className="font-mono-tabular pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-[#D4D4D8] px-1.5 py-0.5 text-[11px] text-[#71717A] sm:inline-block dark:border-[#2E2E2E] dark:text-[#737373]">
            /
          </kbd>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="lg-group inline-flex h-10 items-center p-1">
            {['all', 'shortlisted', 'verified', 'cleared'].map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setFilter(opt)}
                className={`h-full rounded-full px-3 text-xs font-medium capitalize transition-colors ${
                  filter === opt
                    ? 'bg-[#09090B] text-white dark:bg-[#EDEDED] dark:text-black'
                    : 'text-[#52525B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#EDEDED]'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          <Link
            to="/recruiter/comparison"
            className="lg-pill inline-flex h-10 items-center gap-2 px-4 text-xs font-medium whitespace-nowrap"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            <span>3-Candidate Demo</span>
          </Link>
        </div>
      </div>

      {/* Main Asymmetric Vercel-Inspired 2-Column Layout */}
      <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Rail: Metrics / Alerts / Blind Status */}
        <aside className="space-y-6 lg:col-span-4">
          {/* Metrics Card (modeled on Vercel Usage panel) */}
          <div>
            <h2 className="font-display mb-2.5 text-sm font-semibold text-[#09090B] dark:text-[#EDEDED]">
              Metrics
            </h2>
            <div className="lg-card overflow-hidden rounded-xl">
              <div className="flex items-center justify-between gap-2 border-b border-[#E4E4E7] px-4 py-3 dark:border-[#1F1F1F]">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#52525B] dark:text-[#A1A1AA]">
                  <Calendar className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  Current Cohort
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-[11px] font-medium text-[#059669] dark:text-[#10B981]">
                    Cutoff {cutoff}
                  </span>
                  <Link
                    to="/recruiter/reveal"
                    className="lg-pill-dark inline-flex h-7 items-center px-3 text-[11px] font-semibold"
                  >
                    Reveal
                  </Link>
                </div>
              </div>

              <div className="divide-y divide-[#E4E4E7] dark:divide-[#1F1F1F]">
                {usageRows.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-3 px-4 py-3.5 text-[13px]"
                  >
                    <span className="flex items-center gap-2.5 text-[#3F3F46] dark:text-[#C4C4C4]">
                      <MiniRing value={row.current} max={row.max} tone={row.tone} />
                      <span>{row.label}</span>
                    </span>
                    <span className="font-mono-tabular text-xs font-medium text-[#09090B] dark:text-[#EDEDED]">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Alerts Card (modeled on Vercel Alerts box) */}
          <div>
            <h2 className="font-display mb-2.5 text-sm font-semibold text-[#09090B] dark:text-[#EDEDED]">
              Alerts
            </h2>
            <div className="lg-card flex flex-col items-center rounded-xl px-5 py-7 text-center">
              <span className="lg-well inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#52525B] dark:text-[#A1A1AA]">
                <Bell className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </span>
              <p className="mt-3 max-w-[240px] text-[13px] leading-relaxed text-[#52525B] dark:text-[#8A8A8A]">
                {clearedCount > 0
                  ? `${clearedCount} paste burst flag cleared after live defense review.`
                  : 'No unresolved paste or tab-focus anomalies in this cohort.'}
              </p>
              <Link
                to="/reviewer/console"
                className="lg-pill mt-4 inline-flex h-8 items-center px-4 text-xs font-medium"
              >
                Open Reviewer Console
              </Link>
            </div>
          </div>

          {/* Blind Vault Status Card */}
          <div>
            <h2 className="font-display mb-2.5 text-sm font-semibold text-[#09090B] dark:text-[#EDEDED]">
              Identity Vault
            </h2>
            <div className="lg-card flex flex-col items-center rounded-xl px-5 py-7 text-center">
              <span className="lg-well inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#52525B] dark:text-[#A1A1AA]">
                <EyeOff className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </span>
              <p className="mt-3 max-w-[240px] text-[13px] leading-relaxed text-[#52525B] dark:text-[#8A8A8A]">
                Real names, college names, and CGPA stay sealed until Reveal Gate confirmation.
              </p>
              <Link
                to="/recruiter/reveal"
                className="lg-pill mt-4 inline-flex h-8 items-center gap-1.5 px-4 text-xs font-medium"
              >
                <Lock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Inspect Reveal Gate</span>
              </Link>
            </div>
          </div>
        </aside>

        {/* Right Main Column: Stacked Candidate Cards + Trajectory Chart */}
        <section className="space-y-6 lg:col-span-8">
          <div>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h1 className="font-display text-sm font-semibold text-[#09090B] dark:text-[#EDEDED]">
                Blind Shortlist
              </h1>
              <span className="font-mono-tabular text-xs text-[#71717A] dark:text-[#737373]">
                {filtered.length} of {candidates.length} candidates
              </span>
            </div>

            <div className="space-y-3">
              {filtered.map((c) => {
                const isTop = c.shortlisted;
                const ringTone = c.shortlisted
                  ? 'emerald'
                  : c.evidenceStatus === 'cleared'
                  ? 'sky'
                  : 'rose';

                return (
                  <article
                    key={c.id}
                    className="lg-card rounded-xl p-5 transition-colors duration-150"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex min-w-0 items-start gap-3.5">
                        <span
                          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold font-mono-tabular ${
                            isTop
                              ? 'border-[#059669]/30 bg-[#059669]/10 text-[#047857] dark:border-[#10B981]/30 dark:bg-[#10B981]/10 dark:text-[#34D399]'
                              : 'border-[#E4E4E7] bg-[#F4F4F5] text-[#3F3F46] dark:border-[#262626] dark:bg-[#141414] dark:text-[#A1A1AA]'
                          }`}
                        >
                          #{c.blindRank}
                        </span>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-display text-[15px] font-semibold tracking-[-0.01em] text-[#09090B] dark:text-[#EDEDED]">
                              {c.id}
                            </h2>
                            <span className="text-xs text-[#71717A] dark:text-[#737373]">
                              {c.label}
                            </span>
                            <EvidenceBadge status={c.evidenceStatus} />
                          </div>
                          <p className="mt-1 text-[13px] text-[#52525B] dark:text-[#8A8A8A]">
                            {c.defenseRating} · {c.testsPassed}/{c.testsTotal} hidden tests passed
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <span className="font-mono-tabular block text-xs font-medium text-[#09090B] dark:text-[#EDEDED]">
                            {c.blindShortlist}
                          </span>
                          <span className="font-mono-tabular block text-[11px] text-[#71717A] dark:text-[#737373]">
                            Paste max {c.telemetry.maxPasteLength}c
                          </span>
                        </div>
                        <ScoreRing
                          score={c.rubricScore}
                          max={100}
                          size={44}
                          strokeWidth={4}
                          tone={ringTone}
                        />
                      </div>
                    </div>

                    {isTop ? (
                      <Link
                        to="/recruiter/comparison"
                        className="lg-pill-dark mt-4 flex h-9 w-full items-center justify-center gap-2 text-xs font-semibold"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>Compare Against Résumé Baseline</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    ) : (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E4E7] pt-3 text-xs text-[#52525B] dark:border-[#1F1F1F] dark:text-[#737373]">
                        <span className="truncate max-w-md">{c.reviewerDecision.note}</span>
                        <Link
                          to="/reviewer/console"
                          className="font-medium text-[#09090B] hover:underline dark:text-[#EDEDED]"
                        >
                          Audit
                        </Link>
                      </div>
                    )}
                  </article>
                );
              })}

              {filtered.length === 0 && (
                <div className="lg-card rounded-xl px-6 py-10 text-center text-sm text-[#71717A] dark:text-[#737373]">
                  No candidates match your search filter.
                </div>
              )}
            </div>
          </div>

          {/* Score Trajectories Panel */}
          <div className="lg-card rounded-xl p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-semibold text-[#09090B] dark:text-[#EDEDED]">
                  Score Trajectories
                </h2>
                <p className="mt-0.5 text-xs text-[#71717A] dark:text-[#737373]">
                  Evaluation stage progression vs. blind shortlist cutoff ({cutoff})
                </p>
              </div>
              <span className="font-mono-tabular text-xs font-medium text-[#059669] dark:text-[#10B981]">
                +48 pts vs résumé #1
              </span>
            </div>
            <div className="lg-well rounded-lg p-4">
              <CurveChart />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
