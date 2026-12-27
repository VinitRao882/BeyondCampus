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
      ? 'stroke-[#000000] dark:stroke-[#e4e4e4]'
      : tone === 'sky'
      ? 'stroke-[#575757] dark:stroke-[#a7a7a7]'
      : 'stroke-[#696969] dark:stroke-[#7a7a7a]';

  return (
    <svg width="16" height="16" viewBox="0 0 16 16" className="-rotate-90 shrink-0" aria-hidden="true">
      <circle cx="8" cy="8" r={r} fill="none" strokeWidth="2" className="stroke-[#c3c3c3] dark:stroke-[#232323]" />
      <circle cx="8" cy="8" r={r} fill="none" strokeWidth="2" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} className={strokeClass} />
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
        return c.id.toLowerCase().includes(q) || c.label.toLowerCase().includes(q) || c.defenseRating.toLowerCase().includes(q);
      })
      .sort((a, b) => a.blindRank - b.blindRank);
  }, [candidates, filter, query]);

  const testsSum = candidates.reduce((acc, c) => acc + c.testsPassed, 0);
  const testsCap = candidates.reduce((acc, c) => acc + c.testsTotal, 0) || 15;
  const avgScore = candidates.length ? Math.round(candidates.reduce((acc, c) => acc + c.rubricScore, 0) / candidates.length) : 0;
  const shortlistedCount = candidates.filter((c) => c.shortlisted).length;
  const clearedCount = candidates.filter((c) => c.evidenceStatus === 'cleared').length;

  const usageRows = [
    { label: 'Hidden Tests Passed', value: `${testsSum} / ${testsCap}`, current: testsSum, max: testsCap, tone: 'emerald' },
    { label: 'Avg Rubric Score', value: `${avgScore} / 100`, current: avgScore, max: 100, tone: 'neutral' },
    { label: 'Shortlisted Blindly', value: `${shortlistedCount} / ${candidates.length || 3}`, current: shortlistedCount, max: candidates.length || 3, tone: 'sky' },
  ];

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#575757] dark:text-[#7a7a7a]" strokeWidth={1.6} aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Candidates..."
            aria-label="Search candidates"
            className="lg-input h-10 w-full rounded-lg pl-10 pr-10 text-sm text-[#000000] placeholder:text-[#696969] focus:border-[#464646] focus:outline-none dark:text-[#e4e4e4] dark:placeholder:text-[#696969] dark:focus:border-[#575757]"
          />
          <kbd className="font-mono-tabular pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-[#a5a5a5] px-1.5 py-0.5 text-[11px] text-[#575757] sm:inline-block dark:border-[#343434] dark:text-[#7a7a7a]">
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
                  filter === opt ? 'bg-[#000000] text-[#e4e4e4] dark:bg-[#e4e4e4] dark:text-[#000000]' : 'text-[#464646] hover:text-[#000000] dark:text-[#8f8f8f] dark:hover:text-[#e4e4e4]'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          <Link to="/recruiter/comparison" className="lg-pill inline-flex h-10 items-center gap-2 px-4 text-xs font-medium whitespace-nowrap">
            <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            <span>3-Candidate Demo</span>
          </Link>
        </div>
      </div>

      <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="space-y-6 lg:col-span-4">
          <div>
            <h2 className="font-display mb-2.5 text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">Metrics</h2>
            <div className="lg-card overflow-hidden rounded-xl">
              <div className="flex items-center justify-between gap-2 border-b border-[#bcbcbc] px-4 py-3 dark:border-[#232323]">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#464646] dark:text-[#8f8f8f]">
                  <Calendar className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  Current Cohort
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-[11px] font-medium text-[#343434] dark:text-[#a7a7a7]">Cutoff {cutoff}</span>
                  <Link to="/recruiter/reveal" className="lg-pill-dark inline-flex h-7 items-center px-3 text-[11px] font-semibold">Reveal</Link>
                </div>
              </div>
              <div className="divide-y divide-[#bcbcbc] dark:divide-[#232323]">
                {usageRows.map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-3 px-4 py-3.5 text-[13px]">
                    <span className="flex items-center gap-2.5 text-[#343434] dark:text-[#a7a7a7]">
                      <MiniRing value={row.current} max={row.max} tone={row.tone} />
                      <span>{row.label}</span>
                    </span>
                    <span className="font-mono-tabular text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">{row.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div>
            <h2 className="font-display mb-2.5 text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">Alerts</h2>
            <div className="lg-card flex flex-col items-center rounded-xl px-5 py-7 text-center">
              <span className="lg-well inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#464646] dark:text-[#a7a7a7]">
                <Bell className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </span>
              <p className="mt-3 max-w-[240px] text-[13px] leading-relaxed text-[#464646] dark:text-[#7a7a7a]">
                {clearedCount > 0 ? `${clearedCount} paste burst flag cleared after live defense review.` : 'No unresolved paste or tab-focus anomalies in this cohort.'}
              </p>
              <Link to="/reviewer/console" className="lg-pill mt-4 inline-flex h-8 items-center px-4 text-xs font-medium">Open Reviewer Console</Link>
            </div>
          </div>

          <div>
            <h2 className="font-display mb-2.5 text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">Identity Vault</h2>
            <div className="lg-card flex flex-col items-center rounded-xl px-5 py-7 text-center">
              <span className="lg-well inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#464646] dark:text-[#a7a7a7]">
                <EyeOff className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </span>
              <p className="mt-3 max-w-[240px] text-[13px] leading-relaxed text-[#464646] dark:text-[#7a7a7a]">
                Real names, college names, and CGPA stay sealed until Reveal Gate confirmation.
              </p>
              <Link to="/recruiter/reveal" className="lg-pill mt-4 inline-flex h-8 items-center gap-1.5 px-4 text-xs font-medium">
                <Lock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Inspect Reveal Gate</span>
              </Link>
            </div>
          </div>
        </aside>

        <section className="space-y-6 lg:col-span-8">
          <div>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h1 className="font-display text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">Blind Shortlist</h1>
              <span className="font-mono-tabular text-xs text-[#575757] dark:text-[#7a7a7a]">{filtered.length} of {candidates.length} candidates</span>
            </div>

            <div className="space-y-3">
              {filtered.map((c) => {
                const isTop = c.shortlisted;
                const ringTone = c.shortlisted ? 'emerald' : c.evidenceStatus === 'cleared' ? 'sky' : 'rose';
                return (
                  <article key={c.id} className="lg-card rounded-xl p-5 transition-colors duration-150">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex min-w-0 items-start gap-3.5">
                        <span className={`font-mono-tabular inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold ${
                          isTop ? 'border-[#000000] bg-[#000000] text-[#e4e4e4] dark:border-[#e4e4e4] dark:bg-[#e4e4e4] dark:text-[#000000]' : 'border-[#bcbcbc] bg-[#e1e1e1] text-[#343434] dark:border-[#343434] dark:bg-[#1d1d1d] dark:text-[#a7a7a7]'
                        }`}>
                          #{c.blindRank}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-display text-[15px] font-semibold tracking-[-0.01em] text-[#000000] dark:text-[#e4e4e4]">{c.id}</h2>
                            <span className="text-xs text-[#575757] dark:text-[#7a7a7a]">{c.label}</span>
                            <EvidenceBadge status={c.evidenceStatus} />
                          </div>
                          <p className="mt-1 text-[13px] text-[#464646] dark:text-[#8f8f8f]">{c.defenseRating} · {c.testsPassed}/{c.testsTotal} hidden tests passed</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <span className="font-mono-tabular block text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">{c.blindShortlist}</span>
                          <span className="font-mono-tabular block text-[11px] text-[#575757] dark:text-[#7a7a7a]">Paste max {c.telemetry.maxPasteLength}c</span>
                        </div>
                        <ScoreRing score={c.rubricScore} max={100} size={44} strokeWidth={4} tone={ringTone} />
                      </div>
                    </div>

                    {isTop ? (
                      <Link to="/recruiter/comparison" className="lg-pill-dark mt-4 flex h-9 w-full items-center justify-center gap-2 text-xs font-semibold">
                        <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>Compare Against Résumé Baseline</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    ) : (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#bcbcbc] pt-3 text-xs text-[#575757] dark:border-[#232323] dark:text-[#7a7a7a]">
                        <span className="max-w-md truncate">{c.reviewerDecision.note}</span>
                        <Link to="/reviewer/console" className="font-medium text-[#000000] hover:underline dark:text-[#e4e4e4]">Audit</Link>
                      </div>
                    )}
                  </article>
                );
              })}

              {filtered.length === 0 && (
                <div className="lg-card rounded-xl px-6 py-10 text-center text-sm text-[#575757] dark:text-[#7a7a7a]">No candidates match your search filter.</div>
              )}
            </div>
          </div>

          <div className="lg-card rounded-xl p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">Score Trajectories</h2>
                <p className="mt-0.5 text-xs text-[#575757] dark:text-[#7a7a7a]">Evaluation stage progression vs. blind shortlist cutoff ({cutoff})</p>
              </div>
              <span className="font-mono-tabular text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">+48 pts vs résumé #1</span>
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
