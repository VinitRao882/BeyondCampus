import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ShieldCheck,
  ClipboardCheck,
  Lock,
  Code2,
  EyeOff,
} from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import DeckCard from '../components/DeckCard';
import InteractiveGridBg from '../components/InteractiveGridBg';

function ComparisonSlot({
  fromLabel,
  fromValue,
  toLabel,
  toValue,
  accentTo = false,
}) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl border border-slate-900/[0.07] bg-slate-50 p-3 dark:border-white/[0.07] dark:bg-[#0E1520]">
      <div className="min-w-0">
        <span className="block truncate text-[11px] text-slate-500 dark:text-[#8896AA]">
          {fromLabel}
        </span>
        <span className="font-mono-tabular block truncate text-xs font-medium text-slate-700 dark:text-[#A3B1C2]">
          {fromValue}
        </span>
      </div>
      <ArrowRight
        className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-[#8896AA]"
        strokeWidth={1.5}
        aria-hidden="true"
      />
      <div className="min-w-0 text-right">
        <span className="block truncate text-[11px] text-slate-500 dark:text-[#8896AA]">
          {toLabel}
        </span>
        <span
          className={`font-mono-tabular block truncate text-xs font-medium ${
            accentTo
              ? 'text-[#064E3B] dark:text-emerald-300'
              : 'text-slate-900 dark:text-[#EEF2F6]'
          }`}
        >
          {toValue}
        </span>
      </div>
    </div>
  );
}

export default function Landing() {
  const { t } = useI18n();
  const { left, center, right } = t.landing.deck;
  const pageRef = useRef(null);
  const [hoveredCard, setHoveredCard] = useState(null);
  const [deckReady, setDeckReady] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setDeckReady(true), 120);
    return () => window.clearTimeout(id);
  }, []);

  const [, setResizeTick] = useState(0);
  useEffect(() => {
    const onResize = () => setResizeTick((n) => n + 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const getSlotStyle = (card) => {
    const isDesktop =
      typeof window === 'undefined' ? true : window.innerWidth >= 768;
    if (!isDesktop) return undefined;

    if (!deckReady) {
      if (card === 'left') {
        return {
          transform: 'translate3d(48px, 16px, 0) rotate(0deg) scale(0.95)',
          opacity: 0,
          zIndex: 10,
        };
      }
      if (card === 'right') {
        return {
          transform: 'translate3d(-48px, 16px, 0) rotate(0deg) scale(0.95)',
          opacity: 0,
          zIndex: 10,
        };
      }
      return {
        transform: 'translate3d(0, 12px, 0) rotate(0deg) scale(0.97)',
        opacity: 0,
        zIndex: 20,
      };
    }

    if (card === 'left') {
      if (hoveredCard === 'left') {
        return {
          transform: 'translate3d(-8px, -10px, 0) rotate(0deg) scale(1.02)',
          opacity: 1,
          zIndex: 30,
        };
      }
      if (hoveredCard === 'center' || hoveredCard === 'right') {
        return {
          transform: 'translate3d(-12px, 16px, 0) rotate(-2.5deg) scale(0.97)',
          opacity: 0.9,
          zIndex: 10,
        };
      }
      return {
        transform: 'translate3d(6px, 14px, 0) rotate(-2deg) scale(0.97)',
        opacity: 1,
        zIndex: 10,
      };
    }

    if (card === 'center') {
      if (hoveredCard === 'center') {
        return {
          transform: 'translate3d(0, -8px, 0) rotate(0deg) scale(1.03)',
          opacity: 1,
          zIndex: 30,
        };
      }
      if (hoveredCard === 'left') {
        return {
          transform: 'translate3d(10px, 4px, 0) rotate(0.5deg) scale(0.99)',
          opacity: 0.94,
          zIndex: 20,
        };
      }
      if (hoveredCard === 'right') {
        return {
          transform: 'translate3d(-10px, 4px, 0) rotate(-0.5deg) scale(0.99)',
          opacity: 0.94,
          zIndex: 20,
        };
      }
      return {
        transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1.015)',
        opacity: 1,
        zIndex: 20,
      };
    }

    if (hoveredCard === 'right') {
      return {
        transform: 'translate3d(8px, -10px, 0) rotate(0deg) scale(1.02)',
        opacity: 1,
        zIndex: 30,
      };
    }
    if (hoveredCard === 'center' || hoveredCard === 'left') {
      return {
        transform: 'translate3d(12px, 16px, 0) rotate(2.5deg) scale(0.97)',
        opacity: 0.9,
        zIndex: 10,
      };
    }
    return {
      transform: 'translate3d(-6px, 14px, 0) rotate(2deg) scale(0.97)',
      opacity: 1,
      zIndex: 10,
    };
  };

  const roles = [
    {
      to: '/candidate/task',
      Icon: Code2,
      title: t.landing.roles.candidate.title,
      desc: t.landing.roles.candidate.desc,
      action: t.landing.roles.candidate.action,
      step: '01',
    },
    {
      to: '/reviewer/console',
      Icon: ClipboardCheck,
      title: t.landing.roles.reviewer.title,
      desc: t.landing.roles.reviewer.desc,
      action: t.landing.roles.reviewer.action,
      step: '02',
    },
    {
      to: '/recruiter/comparison',
      Icon: EyeOff,
      title: t.landing.roles.recruiter.title,
      desc: t.landing.roles.recruiter.desc,
      action: t.landing.roles.recruiter.action,
      step: '03',
    },
  ];

  return (
    <div
      ref={pageRef}
      className="relative flex min-h-[calc(100vh-4rem)] flex-col overflow-x-clip bg-[#F8FAF9] transition-colors duration-200 dark:bg-[#0B111A]"
    >
      <InteractiveGridBg containerRef={pageRef} />

      {/* Hero Section */}
      <section className="relative z-10 mx-auto w-full max-w-4xl px-4 pb-8 pt-12 text-center sm:px-6 sm:pb-12 sm:pt-16 lg:pt-20">
        <h1 className="bc-enter text-[36px] font-medium leading-[1.06] tracking-[-0.03em] text-slate-900 sm:text-[52px] lg:text-[60px] dark:text-[#EEF2F6]">
          {t.landing.headline}
        </h1>

        <p className="bc-enter bc-delay-1 mx-auto mt-5 max-w-xl text-[16px] leading-[1.6] text-slate-600 sm:text-[18px] dark:text-[#A3B1C2]">
          {t.landing.subhead}
        </p>

        <div className="bc-enter bc-delay-2 mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/candidate/task"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#064E3B] px-6 text-sm font-medium text-white shadow-[0_1px_2px_rgba(15,23,42,0.12)] transition-[background-color,transform] duration-150 hover:bg-[#052E16] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B]/40 focus-visible:ring-offset-2 dark:bg-[#10B981] dark:text-[#042F2E] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] dark:hover:bg-[#34D399] dark:focus-visible:ring-emerald-400/50 dark:focus-visible:ring-offset-[#0B111A]"
          >
            <span>{t.landing.ctaStart}</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </Link>

          <Link
            to="/recruiter/comparison"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-900/[0.12] bg-white px-5 text-sm font-medium text-slate-800 transition-[background-color,border-color,transform] duration-150 hover:border-slate-900/20 hover:bg-slate-50 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B]/35 dark:border-white/[0.12] dark:bg-[#111926] dark:text-[#EEF2F6] dark:hover:border-white/25 dark:hover:bg-[#192334] dark:focus-visible:ring-emerald-400/40"
          >
            <span>{t.landing.ctaCompare}</span>
          </Link>
        </div>
      </section>

      {/* Interactive 3-Card Fanned Dossier Deck */}
      <section
        aria-label="Blind hiring workflow preview"
        className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-16 pt-4 sm:px-6 sm:pb-20"
        onMouseLeave={() => setHoveredCard(null)}
      >
        <div className="flex flex-col items-stretch gap-4 md:flex-row md:items-stretch md:justify-center md:gap-0">
          {/* Left Card — Reviewer Console */}
          <div
            className="bc-deck-slot order-2 md:relative md:order-1 md:w-[32%] md:-mr-4"
            style={getSlotStyle('left')}
            onMouseEnter={() => setHoveredCard('left')}
            onFocus={() => setHoveredCard('left')}
            onBlur={() => setHoveredCard(null)}
          >
            <DeckCard
              to="/reviewer/console"
              Icon={ClipboardCheck}
              moduleLabel={left.moduleLabel}
              badgeText={left.tag}
              badgeClass="border-sky-200/90 bg-sky-50 text-sky-800 dark:border-sky-500/25 dark:bg-sky-500/12 dark:text-sky-300"
              title={left.title}
              subtitle={left.subtitle}
              pills={left.pills}
              action={left.action}
            >
              <ComparisonSlot
                fromLabel={left.fromLabel}
                fromValue={left.fromValue}
                toLabel={left.toLabel}
                toValue={left.toValue}
                accentTo
              />
            </DeckCard>
          </div>

          {/* Center Card — Candidate BC-101 */}
          <div
            className="bc-deck-slot order-1 md:relative md:order-2 md:w-[38%]"
            style={getSlotStyle('center')}
            onMouseEnter={() => setHoveredCard('center')}
            onFocus={() => setHoveredCard('center')}
            onBlur={() => setHoveredCard(null)}
          >
            <DeckCard
              to="/candidate/task"
              Icon={ShieldCheck}
              moduleLabel={center.moduleLabel}
              badgeText={center.tag}
              badgeClass="border-emerald-200/90 bg-emerald-50 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/12 dark:text-emerald-300"
              badgeDot
              title={center.title}
              note={center.collegeNote}
              subtitle={center.subtitle}
              pills={center.pills}
              action={center.action}
              featured
            >
              <div className="rounded-xl border border-slate-900/[0.07] bg-slate-50 p-3 dark:border-white/[0.07] dark:bg-[#0E1520]">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div
                    className="flex items-center gap-1"
                    aria-label="5 of 5 tests passed"
                  >
                    {[0, 1, 2, 3, 4].map((n) => (
                      <span
                        key={n}
                        className="inline-flex h-4 w-4 items-center justify-center rounded-[4px] bg-[#064E3B] text-white dark:bg-[#10B981] dark:text-[#042F2E]"
                      >
                        <Check className="h-2.5 w-2.5" strokeWidth={2.5} aria-hidden="true" />
                      </span>
                    ))}
                  </div>
                  <span className="font-mono-tabular font-medium text-[#064E3B] dark:text-emerald-300">
                    {center.metaValue}
                  </span>
                </div>

                <div className="relative mt-3 h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-[#059669] dark:bg-[#10B981]"
                    style={{ width: '92%' }}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 left-3/4 h-2.5 w-[1.5px] bg-slate-500/80 dark:bg-slate-300/60"
                  />
                </div>

                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-[#8896AA]">
                  <span>{center.metaLabel}</span>
                  <span className="font-mono-tabular">{center.cutoffLabel}</span>
                </div>
              </div>
            </DeckCard>
          </div>

          {/* Right Card — Recruiter Portal */}
          <div
            className="bc-deck-slot order-3 md:relative md:order-3 md:w-[32%] md:-ml-4"
            style={getSlotStyle('right')}
            onMouseEnter={() => setHoveredCard('right')}
            onFocus={() => setHoveredCard('right')}
            onBlur={() => setHoveredCard(null)}
          >
            <DeckCard
              to="/recruiter/comparison"
              Icon={Lock}
              moduleLabel={right.moduleLabel}
              badgeText={right.tag}
              badgeClass="border-slate-200 bg-slate-100 text-slate-700 dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-slate-300"
              title={right.title}
              subtitle={right.subtitle}
              pills={right.pills}
              action={right.action}
            >
              <ComparisonSlot
                fromLabel={right.fromLabel}
                fromValue={right.fromValue}
                toLabel={right.toLabel}
                toValue={right.toValue}
                accentTo
              />
            </DeckCard>
          </div>
        </div>
      </section>

      {/* Quiet 3-Step Workflow Overview */}
      <section className="relative z-10 mt-auto border-t border-slate-900/[0.07] bg-white/70 dark:border-white/[0.07] dark:bg-[#0E1520]/70">
        <div className="mx-auto grid max-w-6xl grid-cols-1 divide-y divide-slate-900/[0.07] px-4 sm:px-6 md:grid-cols-3 md:divide-x md:divide-y-0 dark:divide-white/[0.07]">
          {roles.map(({ to, Icon, title, desc, action, step }) => (
            <Link
              key={to}
              to={to}
              className="group flex flex-col gap-3 py-6 transition-colors duration-150 md:px-6 md:py-8 md:first:pl-0 md:last:pr-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#064E3B]/35 dark:focus-visible:ring-emerald-400/40"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-900/[0.08] bg-white text-slate-600 dark:border-white/[0.1] dark:bg-[#111926] dark:text-[#A3B1C2]">
                  <Icon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </span>
                <span className="font-mono-tabular text-xs text-slate-500 dark:text-[#8896AA]">
                  {step}
                </span>
              </div>
              <div>
                <h2 className="text-[15px] font-medium text-slate-900 dark:text-[#EEF2F6]">
                  {title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-[#A3B1C2]">
                  {desc}
                </p>
              </div>
              <span className="mt-auto inline-flex items-center gap-1.5 text-xs font-medium text-[#064E3B] dark:text-emerald-300">
                <span>{action}</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-1"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
