import { useEffect, useRef, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Code2,
  ClipboardCheck,
  Users,
  Lock,
  Wifi,
  Activity,
  Mic,
  ShieldCheck,
} from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import { CANDIDATES, SHORTLIST_CUTOFF } from '../services/mockData';

const AUTO_GLIDE_MS = 4500;

function StepVisual({ index, visual }) {
  if (index === 0) {
    return (
      <div className="rounded-xl border border-slate-900/[0.08] bg-slate-50 p-3">
        <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#059669]"
              aria-hidden="true"
            />
            {visual.tag}
          </span>
        </div>
        <div className="font-mono-tabular mt-2 truncate rounded-lg border border-slate-900/[0.08] bg-white px-2.5 py-1.5 text-[11px] text-slate-800">
          {visual.rowA}
        </div>
        <p className="mt-2 text-[11px] text-slate-500">{visual.rowB}</p>
      </div>
    );
  }

  if (index === 1) {
    return (
      <div className="rounded-xl border border-slate-900/[0.08] bg-slate-50 p-3">
        <span className="block text-[11px] font-medium text-slate-500">
          {visual.tag}
        </span>
        <div className="mt-2 space-y-2">
          <div className="flex items-center gap-2 text-[11px] text-slate-700">
            <span className="w-20 shrink-0 truncate">{visual.metricA}</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-900/[0.08]">
              <div className="h-full w-4/5 rounded-full bg-[#059669]" />
            </div>
            <span className="font-mono-tabular w-6 text-right text-slate-600">
              42
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-700">
            <span className="w-20 shrink-0 truncate">{visual.metricB}</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-900/[0.08]">
              <div className="h-full w-1/5 rounded-full bg-slate-400" />
            </div>
            <span className="font-mono-tabular w-6 text-right text-slate-600">
              0
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-700">
            <span className="w-20 shrink-0 truncate">{visual.metricC}</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-900/[0.08]">
              <div className="h-full w-1/4 rounded-full bg-slate-400" />
            </div>
            <span className="font-mono-tabular w-6 text-right text-slate-600">
              1
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (index === 2) {
    return (
      <div className="rounded-xl border border-slate-900/[0.08] bg-slate-50 p-3">
        <span className="block text-[11px] font-medium text-slate-500">
          {visual.tag}
        </span>
        <div className="mt-2 rounded-lg border border-slate-900/[0.08] bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-800">
          &ldquo;{visual.prompt}&rdquo;
        </div>
        <div className="mt-2 flex items-center gap-2 text-[11px] text-[#065f46]">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#059669]" />
          <span className="truncate">{visual.answer}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-emerald-700/20 bg-emerald-50/50 p-3">
      <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#065f46]">
        <span>{visual.tag}</span>
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-slate-900/[0.08] bg-white px-2.5 py-2">
        <div>
          <span className="font-mono-tabular block text-xs font-medium text-slate-900">
            {visual.id}
          </span>
          <span className="block text-[11px] text-slate-500">
            {visual.state}
          </span>
        </div>
        <span className="font-mono-tabular rounded-[6px] bg-[#065f46]/10 px-2 py-0.5 text-[11px] font-medium text-[#065f46]">
          {visual.score}
        </span>
      </div>
    </div>
  );
}

export default function Landing() {
  const { t } = useI18n();
  const trackRef = useRef(null);
  const [activeStep, setActiveStep] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const steps = t.landing.howItWorks.steps;
  const stepIcons = [Wifi, Activity, Mic, ShieldCheck];

  const rankedCandidates = [...CANDIDATES].sort(
    (a, b) => a.blindRank - b.blindRank
  );

  const roles = [
    {
      key: 'candidate',
      to: '/candidate/task',
      Icon: Code2,
      delayClass: 'bc-delay-1',
      ...t.landing.roles.candidate,
    },
    {
      key: 'reviewer',
      to: '/reviewer/console',
      Icon: ClipboardCheck,
      delayClass: 'bc-delay-2',
      ...t.landing.roles.reviewer,
    },
    {
      key: 'recruiter',
      to: '/recruiter/dashboard',
      Icon: Users,
      delayClass: 'bc-delay-3',
      ...t.landing.roles.recruiter,
    },
  ];

  const getDecisionLabel = (candidate) => {
    if (candidate.shortlisted) return t.landing.ledger.shortlisted;
    if (candidate.evidenceStatus === 'cleared') return t.landing.ledger.cleared;
    return t.landing.ledger.belowCutoff;
  };

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  const scrollToStep = useCallback(
    (index) => {
      const next = (index + steps.length) % steps.length;
      setActiveStep(next);
      const track = trackRef.current;
      if (!track) return;
      const firstCard = track.children[0];
      const card = track.children[next];
      if (!card || !firstCard) return;
      track.scrollTo({
        left: card.offsetLeft - firstCard.offsetLeft,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    },
    [steps.length, reducedMotion]
  );

  // Sync active dot when the user swipes horizontally on mobile/touchpad
  const handleTrackScroll = () => {
    const track = trackRef.current;
    if (!track) return;
    const cards = Array.from(track.children);
    if (!cards.length) return;
    const baseOffset = cards[0].offsetLeft;
    const currentLeft = track.scrollLeft;
    let closestIdx = 0;
    let minDiff = Infinity;
    cards.forEach((card, idx) => {
      const diff = Math.abs(card.offsetLeft - baseOffset - currentLeft);
      if (diff < minDiff) {
        minDiff = diff;
        closestIdx = idx;
      }
    });
    if (closestIdx !== activeStep) {
      setActiveStep(closestIdx);
    }
  };

  // Gentle auto-glide across the 4 workflow cards (resets after manual navigation)
  useEffect(() => {
    if (isPaused || reducedMotion) return;
    const timer = window.setInterval(() => {
      const next = (activeStep + 1) % steps.length;
      setActiveStep(next);
      const track = trackRef.current;
      const firstCard = track?.children[0];
      const card = track?.children[next];
      if (track && firstCard && card) {
        track.scrollTo({
          left: card.offsetLeft - firstCard.offsetLeft,
          behavior: 'smooth',
        });
      }
    }, AUTO_GLIDE_MS);
    return () => window.clearInterval(timer);
  }, [activeStep, isPaused, reducedMotion, steps.length]);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      {/* Asymmetric Split Hero with Staggered Slide-In */}
      <section className="grid grid-cols-1 items-center gap-12 py-12 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:py-24">
        {/* Left: Copy & Primary Actions */}
        <div className="lg:col-span-6">
          <h1 className="bc-slide-up max-w-xl text-[36px] font-medium leading-[1.06] tracking-[-0.025em] text-slate-900 sm:text-[52px] sm:tracking-[-0.03em] lg:text-[56px]">
            {t.landing.headline}
          </h1>

          <p className="bc-slide-up bc-delay-1 mt-5 max-w-[34rem] text-[16px] leading-[1.6] text-slate-600 sm:text-[18px]">
            {t.landing.subhead}
          </p>

          <div className="bc-slide-up bc-delay-2 mt-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-5">
            <Link
              to="/candidate/workspace"
              className="group inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#065f46] px-5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(15,23,42,0.08)] transition-[background-color,transform,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:bg-[#059669] hover:shadow-[0_10px_24px_-10px_rgba(6,95,70,0.45)] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#065f46]/40 focus-visible:ring-offset-2 sm:w-auto"
            >
              <span>{t.landing.ctaStart}</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1"
                strokeWidth={1.5}
              />
            </Link>

            <Link
              to="/recruiter/comparison"
              className="group inline-flex h-11 items-center gap-1.5 px-1 text-sm font-medium text-slate-700 underline decoration-slate-300 underline-offset-4 transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:text-slate-900 hover:decoration-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#065f46]/40"
            >
              <span>{t.landing.ctaCompare}</span>
              <ArrowRight
                className="h-4 w-4 text-slate-500 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1 group-hover:text-slate-900"
                strokeWidth={1.5}
              />
            </Link>
          </div>
        </div>

        {/* Right: Coded Blind Shortlist Ledger (real seeded 3-candidate data) */}
        <div className="bc-slide-right bc-delay-2 lg:col-span-6">
          <div className="overflow-hidden rounded-2xl border border-slate-900/10 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition-[border-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-slate-900/20 hover:shadow-[0_16px_36px_-18px_rgba(15,23,42,0.16)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/[0.08] bg-slate-50 px-5 py-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-900">
                  {t.landing.ledger.title}
                </span>
                <span className="text-xs text-slate-500">
                  · {t.landing.ledger.task}
                </span>
              </div>
              <span className="font-mono-tabular rounded-[6px] border border-slate-900/10 bg-white px-2 py-0.5 text-xs text-slate-600">
                {t.landing.ledger.cutoff} {SHORTLIST_CUTOFF}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-900/[0.06] text-xs font-normal text-slate-500">
                    <th className="w-10 py-3 pl-5 pr-2 font-normal">
                      {t.landing.ledger.colRank}
                    </th>
                    <th className="py-3 pr-3 font-normal">
                      {t.landing.ledger.colId}
                    </th>
                    <th className="hidden py-3 pr-3 font-normal sm:table-cell">
                      {t.landing.ledger.colTests}
                    </th>
                    <th className="py-3 pr-3 text-right font-normal">
                      {t.landing.ledger.colScore}
                    </th>
                    <th className="py-3 pl-2 pr-5 text-right font-normal">
                      {t.landing.ledger.colStatus}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/[0.06]">
                  {rankedCandidates.map((candidate) => {
                    const pct = Math.round(
                      (candidate.testsPassed / candidate.testsTotal) * 100
                    );
                    const isLeader = candidate.shortlisted;

                    return (
                      <tr
                        key={candidate.id}
                        className={`transition-colors duration-150 ${
                          isLeader
                            ? 'bg-emerald-50/40 hover:bg-emerald-50/70'
                            : 'bg-white hover:bg-slate-50'
                        }`}
                      >
                        <td className="font-mono-tabular py-4 pl-5 pr-2 text-xs text-slate-500">
                          {candidate.blindRank}
                        </td>
                        <td className="py-4 pr-3">
                          <span className="font-mono-tabular block text-[13px] font-medium text-slate-900">
                            {candidate.id}
                          </span>
                          <span className="block text-xs text-slate-500">
                            {t.landing.ledger.hiddenCollege}
                          </span>
                        </td>
                        <td className="hidden py-4 pr-3 sm:table-cell">
                          <div className="flex items-center gap-2">
                            <div
                              className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-900/[0.08]"
                              aria-hidden="true"
                            >
                              <div
                                className={`h-full rounded-full ${
                                  isLeader ? 'bg-[#065f46]' : 'bg-slate-400'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="font-mono-tabular text-xs text-slate-600">
                              {candidate.testsPassed}/{candidate.testsTotal}
                            </span>
                          </div>
                        </td>
                        <td className="font-mono-tabular py-4 pr-3 text-right text-[13px] font-medium text-slate-900">
                          {candidate.rubricScore}
                        </td>
                        <td className="py-4 pl-2 pr-5 text-right">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-[6px] px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
                              isLeader
                                ? 'bg-[#065f46]/10 text-[#065f46]'
                                : candidate.evidenceStatus === 'cleared'
                                ? 'bg-slate-100 text-slate-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {isLeader && (
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-[#059669]"
                                aria-hidden="true"
                              />
                            )}
                            {getDecisionLabel(candidate)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/[0.08] bg-slate-50/70 px-5 py-3 text-xs">
              <span className="inline-flex items-center gap-2 text-slate-500">
                <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                <span>{t.landing.ledger.footerLock}</span>
              </span>
              <Link
                to="/recruiter/comparison"
                className="font-medium text-[#065f46] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#065f46]/40"
              >
                {t.landing.ledger.footerLink}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Compact Border-Separated Proof Strip */}
      <section
        aria-label="Platform properties"
        className="bc-slide-up bc-delay-3 border-y border-slate-900/[0.08]"
      >
        <ul className="grid grid-cols-2 sm:grid-cols-4">
          {t.landing.proofStrip.map((item, idx) => (
            <li
              key={item}
              className={`flex items-center justify-center px-4 py-4 text-center text-[13px] font-medium text-slate-600 border-slate-900/[0.08] ${
                idx % 2 === 1 ? 'border-l' : ''
              } ${idx >= 2 ? 'border-t sm:border-t-0' : ''} ${
                idx > 0 ? 'sm:border-l' : 'sm:border-l-0'
              }`}
            >
              {item}
            </li>
          ))}
        </ul>
      </section>

      {/* Interactive 4-Step Sliding Cards Carousel */}
      <section
        aria-label={t.landing.howItWorks.heading}
        className="bc-slide-up bc-delay-4 py-12 sm:py-16"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onFocus={() => setIsPaused(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            setIsPaused(false);
          }
        }}
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-[20px] font-medium tracking-[-0.015em] text-slate-900 sm:text-[24px]">
              {t.landing.howItWorks.heading}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {t.landing.howItWorks.subhead}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollToStep(activeStep - 1)}
              aria-label={t.landing.howItWorks.prevAria}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-900/10 bg-white text-slate-700 transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-slate-900/25 hover:bg-slate-50 active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#065f46]/40"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={() => scrollToStep(activeStep + 1)}
              aria-label={t.landing.howItWorks.nextAria}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-900/10 bg-white text-slate-700 transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-slate-900/25 hover:bg-slate-50 active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#065f46]/40"
            >
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Swipeable Horizontal Track */}
        <div
          ref={trackRef}
          onScroll={handleTrackScroll}
          onTouchStart={() => setIsPaused(true)}
          onTouchEnd={() => setIsPaused(false)}
          className="no-scrollbar relative -mx-4 mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-4 pb-3 sm:mx-0 sm:gap-5 sm:px-0"
        >
          {steps.map((step, idx) => {
            const Icon = stepIcons[idx] || ShieldCheck;
            const isActive = idx === activeStep;

            return (
              <article
                key={step.num}
                onClick={() => scrollToStep(idx)}
                className={`group relative flex w-[84%] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border bg-white p-6 transition-[transform,border-color,box-shadow] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 hover:shadow-[0_14px_30px_-14px_rgba(15,23,42,0.16)] sm:w-[340px] lg:w-[360px] ${
                  isActive
                    ? 'border-[#059669]/40 shadow-[0_8px_24px_-14px_rgba(6,95,70,0.25)]'
                    : 'border-slate-900/10 hover:border-[#059669]/35'
                }`}
              >
                {/* Animated Emerald Top Accent Indicator */}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-[2px] origin-left bg-[#059669] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isActive
                      ? 'scale-x-100'
                      : 'scale-x-0 group-hover:scale-x-100'
                  }`}
                />

                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors duration-200 ${
                      isActive
                        ? 'border-[#059669]/25 bg-emerald-50 text-[#065f46]'
                        : 'border-slate-900/[0.08] bg-slate-50 text-slate-600 group-hover:border-[#059669]/25 group-hover:bg-emerald-50 group-hover:text-[#065f46]'
                    }`}
                  >
                    <Icon className="h-4 w-4" strokeWidth={1.5} />
                  </span>
                  <span className="font-mono-tabular text-xs font-medium text-slate-500">
                    {step.num} / 04
                  </span>
                </div>

                <h3 className="mt-4 text-[16px] font-medium leading-snug text-slate-900">
                  {step.title}
                </h3>

                <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">
                  {step.desc}
                </p>

                <div className="mt-5">
                  <StepVisual index={idx} visual={step.visual} />
                </div>

                <Link
                  to={step.to}
                  onClick={(e) => e.stopPropagation()}
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#065f46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#065f46]/40"
                >
                  <span>{step.cta}</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1"
                    strokeWidth={1.5}
                  />
                </Link>
              </article>
            );
          })}
        </div>

        {/* Step Indicator Dots + Glide Progress Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2" role="tablist" aria-label="Workflow steps">
            {steps.map((step, idx) => {
              const isActive = idx === activeStep;
              return (
                <button
                  key={step.num}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`${step.num}: ${step.title}`}
                  onClick={() => scrollToStep(idx)}
                  className={`relative h-1.5 overflow-hidden rounded-full transition-[width,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#065f46]/40 ${
                    isActive
                      ? 'w-10 bg-slate-900/15'
                      : 'w-2 bg-slate-900/15 hover:bg-slate-900/30'
                  }`}
                >
                  {isActive && !reducedMotion && (
                    <span
                      key={`bar-${activeStep}`}
                      className={`bc-progress-bar block h-full w-full rounded-full bg-[#065f46] ${
                        isPaused ? 'bc-progress-paused' : ''
                      }`}
                    />
                  )}
                  {isActive && reducedMotion && (
                    <span className="block h-full w-full rounded-full bg-[#065f46]" />
                  )}
                </button>
              );
            })}
          </div>

          <span className="font-mono-tabular text-xs text-slate-500">
            0{activeStep + 1} / 04
            {isPaused ? ` · ${t.landing.howItWorks.pauseLabel}` : ''}
          </span>
        </div>
      </section>

      {/* Role Selector Cards (Animated 3-Column Grid) */}
      <section className="border-t border-slate-900/[0.08] py-12 sm:py-16">
        <h2 className="text-sm font-medium text-slate-500">
          {t.landing.chooseRole}
        </h2>

        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
          {roles.map(({ key, to, Icon, delayClass, title, desc, action }) => (
            <Link
              key={key}
              to={to}
              className={`bc-slide-up ${delayClass} group relative flex flex-col overflow-hidden rounded-2xl border border-slate-900/10 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-[transform,border-color,box-shadow,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 hover:border-[#059669]/35 hover:shadow-[0_14px_30px_-14px_rgba(15,23,42,0.16)] active:translate-y-0 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#065f46]/40`}
            >
              {/* Tactile Emerald Left Edge Reveal */}
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-[3px] origin-top scale-y-0 bg-[#059669] transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-y-100"
              />

              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-900/[0.08] bg-slate-50 text-slate-600 transition-colors duration-200 group-hover:border-[#059669]/25 group-hover:bg-emerald-50 group-hover:text-[#065f46]">
                <Icon className="h-4 w-4" strokeWidth={1.5} />
              </span>

              <h3 className="mt-5 text-[16px] font-medium leading-snug text-slate-900">
                {title}
              </h3>

              <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">
                {desc}
              </p>

              <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#065f46]">
                <span>{action}</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1.5"
                  strokeWidth={1.5}
                />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
