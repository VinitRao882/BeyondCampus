import ReviewRoundPicker from '../../components/ReviewRoundPicker';
import RecruiterJobs from '../../components/RecruiterJobs';
import { useAuth } from '../../context/AuthContext';
import TeachBackEvidence from '../../components/TeachBackEvidence';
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
import { useI18n } from '../../hooks/useI18n';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import { USE_MOCK_API } from '../../services/api';
import { assessmentSource } from '../../services/workflowRules';
import TaskPublisher from './TaskPublisher';
import EvidenceBadge from '../../components/EvidenceBadge';
import ScoreRing from '../../components/ScoreRing';
import CurveChart from '../../components/CurveChart';

function MiniRing({ value = 0, max = 100, tone = 'emerald' }) {
  const r = 6.5;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  const strokeClass =
    tone === 'emerald'
      ? 'stroke-[#eb5e28]'
      : tone === 'sky'
      ? 'stroke-[#6a655e] dark:stroke-[#ccc5b9]'
      : 'stroke-[#ab9f8b] dark:stroke-[#928c84]';

  return (
    <svg width="16" height="16" viewBox="0 0 16 16" className="-rotate-90 shrink-0" aria-hidden="true">
      <circle cx="8" cy="8" r={r} fill="none" strokeWidth="2" className="stroke-[#e0dcd4] dark:stroke-[#34312e]" />
      <circle cx="8" cy="8" r={r} fill="none" strokeWidth="2" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} className={strokeClass} />
    </svg>
  );
}

export default function Dashboard() {
  const { t, l, lang } = useI18n();
  const rc = t.recruiter;
  const { session } = useAuth();
  const { candidates, shortlistCutoff: cutoff, workflowError, scoresLocked, canManageScores, setShortlistCutoff } = useBeyondCampus();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [draftCutoff, setDraftCutoff] = useState(cutoff);
  const [savingCutoff, setSavingCutoff] = useState(false);
  const [cutoffError, setCutoffError] = useState('');
  useEffect(() => setDraftCutoff(cutoff), [cutoff]);
  const saveCutoff = async (event) => {
    event.preventDefault();
    if (!canManageScores || scoresLocked) return;
    setSavingCutoff(true); setCutoffError('');
    try { await setShortlistCutoff(draftCutoff); }
    catch { setCutoffError(lang === 'hi' ? 'कटऑफ सेव नहीं हो सका। पेज रीफ़्रेश करके फिर प्रयास करें।' : 'Could not save the cutoff. Refresh to check the current cutoff and try again.'); }
    finally { setSavingCutoff(false); }
  };
  const searchRef = useRef(null);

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
  const testsCap = candidates.reduce((acc, c) => acc + c.testsTotal, 0);
  const avgScore = candidates.length ? Math.round(candidates.reduce((acc, c) => acc + c.rubricScore, 0) / candidates.length) : 0;
  const shortlistedCount = candidates.filter((c) => c.shortlisted).length;
  const clearedCount = candidates.filter((c) => c.evidenceStatus === 'cleared').length;

  const usageRows = [
    { label: rc.hiddenTestsPassed, value: `${testsSum} / ${testsCap}`, current: testsSum, max: testsCap, tone: 'emerald' },
    { label: rc.avgRubricScore, value: `${avgScore} / 100`, current: avgScore, max: 100, tone: 'neutral' },
    { label: rc.shortlistedBlindly, value: `${shortlistedCount} / ${candidates.length}`, current: shortlistedCount, max: candidates.length, tone: 'sky' },
  ];

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
      <ReviewRoundPicker />
      {!USE_MOCK_API && !session?.offlineOnly && <RecruiterJobs key={session?.userId || session?.id || session?.email} />}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#575757] dark:text-[#7a7a7a]" strokeWidth={1.6} aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={rc.searchPlaceholder}
            aria-label={rc.searchPlaceholder}
            className="lg-input h-10 w-full rounded-lg pl-10 pr-10 text-sm text-[#252422] placeholder:text-[#928c84] focus:border-[#eb5e28] focus:outline-none dark:text-[#fffcf2] dark:placeholder:text-[#807d76] dark:focus:border-[#ef7f53]"
          />
          <kbd className="font-mono-tabular pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-[#d6d0c6] px-1.5 py-0.5 text-[11px] text-[#6a655e] sm:inline-block dark:border-[#403d39] dark:text-[#928c84]">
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
                className={`h-full rounded-full px-3 text-xs font-medium transition-colors ${
                  filter === opt ? 'bg-[#eb5e28] text-[#fffcf2]' : 'text-[#6a655e] hover:text-[#252422] dark:text-[#aba8a4] dark:hover:text-[#fffcf2]'
                }`}
              >
                {rc.filters[opt]}
              </button>
            ))}
          </div>

          <Link to="/recruiter/comparison" className="lg-pill inline-flex h-10 items-center gap-2 px-4 text-xs font-medium whitespace-nowrap">
            <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            <span>{rc.demoBtn}</span>
          </Link>
        </div>
      </div>

      {workflowError && <p role="alert" className="mt-3 text-sm text-red-600">{workflowError} — refresh to retry.</p>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span>{lang === 'hi' ? 'मूल्यांकन बनाएँ → अनाम परिणाम देखें → चयन तय करें → निमंत्रण और सहमति से पहचान दिखाएँ' : 'Create assessments → Review anonymous results → Finalize shortlist → Invite & reveal with consent'}</span>
        {!USE_MOCK_API && <a href="#create-assessment" className="lg-pill-primary px-4 py-2 font-semibold">{lang === 'hi' ? 'मूल्यांकन बनाएँ' : 'Create assessment'}</a>}
      </div>
      <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="space-y-6 lg:col-span-4">
          <div>
            <h2 className="font-display mb-2.5 text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">{rc.metricsTitle}</h2>
            <div className="lg-card overflow-hidden rounded-xl">
              <div className="flex items-center justify-between gap-2 border-b border-[#e0dcd4] px-4 py-3 dark:border-[#34312e]">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#464646] dark:text-[#8f8f8f]">
                  <Calendar className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  {rc.currentCohort}
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-[11px] font-medium text-[#343434] dark:text-[#a7a7a7]">{t.reviewer.cutoffLabel} {cutoff}</span>
                  <Link to="/recruiter/reveal" className="lg-pill-dark inline-flex h-7 items-center px-3 text-[11px] font-semibold">{rc.revealBtn}</Link>
                </div>
              </div>
              <form onSubmit={saveCutoff} className="p-4 border-b border-current/10 space-y-2">
                <label htmlFor="shortlist-cutoff" className="text-xs font-semibold">{lang === 'hi' ? 'चयन के लिए न्यूनतम स्कोर' : 'Minimum shortlist score'}: {draftCutoff}/100</label>
                <input id="shortlist-cutoff" type="range" min="40" max="95" step="1" value={draftCutoff} onChange={e => setDraftCutoff(Number(e.target.value))} disabled={!canManageScores || scoresLocked || savingCutoff || Boolean(workflowError)} className="w-full accent-[#eb5e28]" />
                <button type="submit" className="lg-pill px-3 py-1 text-xs disabled:opacity-50" disabled={!canManageScores || scoresLocked || savingCutoff || Boolean(workflowError) || draftCutoff === cutoff}>{savingCutoff ? (lang === 'hi' ? 'सेव हो रहा है…' : 'Saving…') : (lang === 'hi' ? 'कटऑफ सेव करें' : 'Save cutoff')}</button>
                {scoresLocked && <p role="status" className="text-xs">{lang === 'hi' ? 'स्कोर लॉक हैं; कटऑफ नहीं बदल सकता।' : 'Scores are locked; the cutoff cannot change.'}</p>}
                {!scoresLocked && !canManageScores && <p role="status" className="text-xs">{lang === 'hi' ? 'साझा मूल्यांकन का कटऑफ समीक्षक तय करते हैं।' : 'A reviewer manages the cutoff for shared assessments.'}</p>}
                {cutoffError && <p role="alert" className="text-xs text-red-600">{cutoffError}</p>}
              </form>
              <div className="divide-y divide-[#e0dcd4] dark:divide-[#34312e]">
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
            <h2 className="font-display mb-2.5 text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">{rc.alertsTitle}</h2>
            <div className="lg-card flex flex-col items-center rounded-xl px-5 py-7 text-center">
              <span className="lg-well inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#464646] dark:text-[#a7a7a7]">
                <Bell className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </span>
              <p className="mt-3 max-w-[240px] text-[13px] leading-relaxed text-[#464646] dark:text-[#7a7a7a]">
                {clearedCount > 0 ? rc.alertsClearedTpl.replace('{count}', String(clearedCount)) : rc.alertsNone}
              </p>
              <p className="mt-4 text-xs">{lang === "hi" ? "समीक्षा निर्णय एडमिन द्वारा किए जाते हैं" : "Review decisions are made by the admin."}</p>
            </div>
          </div>

          <div>
            <h2 className="font-display mb-2.5 text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">{rc.vaultTitle}</h2>
            <div className="lg-card flex flex-col items-center rounded-xl px-5 py-7 text-center">
              <span className="lg-well inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#464646] dark:text-[#a7a7a7]">
                <EyeOff className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </span>
              <p className="mt-3 max-w-[240px] text-[13px] leading-relaxed text-[#464646] dark:text-[#7a7a7a]">
                {rc.vaultDesc}
              </p>
              <Link to="/recruiter/reveal" className="lg-pill mt-4 inline-flex h-8 items-center gap-1.5 px-4 text-xs font-medium">
                <Lock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>{rc.inspectRevealBtn}</span>
              </Link>
            </div>
          </div>
        </aside>

        <section className="space-y-6 lg:col-span-8">
          <div>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h1 className="font-display text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">{rc.dashboardTitle}</h1>
              <span className="font-mono-tabular text-xs text-[#575757] dark:text-[#7a7a7a]">
                {rc.ofCandidatesTpl.replace('{shown}', String(filtered.length)).replace('{total}', String(candidates.length))}
              </span>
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
                          isTop ? 'border-[#eb5e28] bg-[#eb5e28] text-[#fffcf2]' : 'border-[#d6d0c6] bg-[#f5f3f1] text-[#403d39] dark:border-[#403d39] dark:bg-[#161615] dark:text-[#ccc5b9]'
                        }`}>
                          #{c.blindRank}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-display text-[15px] font-semibold tracking-[-0.01em] text-[#000000] dark:text-[#e4e4e4]">{c.id}</h2>
                            <span className="text-xs text-[#575757] dark:text-[#7a7a7a]">{l(c.label)} · {assessmentSource(c, USE_MOCK_API)}</span>
                            <EvidenceBadge status={c.evidenceStatus} />
                          </div>
                          <p className="mt-1 text-[13px] text-[#464646] dark:text-[#8f8f8f]">{l(c.defenseRating)} · {c.testsPassed}/{c.testsTotal} {rc.hiddenTestsPassedRow}</p>
                          <TeachBackEvidence candidate={c} />
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <span className="font-mono-tabular block text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">{l(c.blindShortlist)}</span>
                          <span className="font-mono-tabular block text-[11px] text-[#575757] dark:text-[#7a7a7a]">{rc.pasteMaxLabel} {c.telemetry.maxPasteLength}c</span>
                        </div>
                        <ScoreRing score={c.rubricScore} max={100} size={44} strokeWidth={4} tone={ringTone} />
                      </div>
                    </div>

                    {isTop ? (
                      <Link to="/recruiter/comparison" className="lg-pill-dark mt-4 flex h-9 w-full items-center justify-center gap-2 text-xs font-semibold">
                        <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>{rc.compareBaselineBtn}</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    ) : (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#e0dcd4] pt-3 text-xs text-[#6a655e] dark:border-[#34312e] dark:text-[#928c84]">
                        <span className="max-w-md truncate">{l(c.reviewerDecision.note)}</span>
                        <span className="text-xs">{lang === "hi" ? "एडमिन समीक्षा" : "Admin review"}</span>
                      </div>
                    )}
                  </article>
                );
              })}

              {filtered.length === 0 && (
                <div className="lg-card rounded-xl px-6 py-10 text-center text-sm text-[#575757] dark:text-[#7a7a7a]">{rc.noCandidatesMatch}</div>
              )}
            </div>
          </div>

          <div className="lg-card rounded-xl p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">{rc.trajectoriesTitle}</h2>
                <p className="mt-0.5 text-xs text-[#575757] dark:text-[#7a7a7a]">{rc.trajectoriesSubTpl.replace('{cutoff}', String(cutoff))}</p>
              </div>
              <span className="font-mono-tabular text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">{rc.vsResumeLead}</span>
            </div>
            <div className="lg-well rounded-lg p-4">
              <CurveChart />
            </div>
          </div>
        </section>
      </div>
      <div id="create-assessment" className="scroll-mt-24"><TaskPublisher /></div>
    </div>
  );
}
