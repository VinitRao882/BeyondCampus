import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ShieldCheck,
  ClipboardCheck,
  Lock,
} from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import DeckCard from '../components/DeckCard';
import InteractiveGridBg from '../components/InteractiveGridBg';

function ComparisonSlot({ fromLabel, fromValue, toLabel, toValue, accentTo = false }) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl border border-emerald-950/[0.07] bg-[#f8faf9] p-2.5">
      <div className="min-w-0">
        <span className="block truncate text-[11px] text-slate-500">
          {fromLabel}
        </span>
        <span className="font-mono-tabular block truncate text-xs font-medium text-slate-700">
          {fromValue}
        </span>
      </div>
      <ArrowRight
        className="h-3.5 w-3.5 shrink-0 text-slate-400"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <div className="min-w-0 text-right">
        <span className="block truncate text-[11px] text-slate-500">
          {toLabel}
        </span>
        <span
          className={`font-mono-tabular block truncate text-xs font-semibold ${
            accentTo ? 'text-[#064e3b]' : 'text-slate-900'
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

  // Let headline lead first, then fan the 3 cards smoothly outward from center
  useEffect(() => {
    const id = window.setTimeout(() => setDeckReady(true), 160);
    return () => window.clearTimeout(id);
  }, []);

  // Coordinated sibling transforms: pure GPU translate/rotate/scale around bottom-center pivot
  const getSlotStyle = (card) => {
    const isDesktop =
      typeof window === 'undefined' ? true : window.innerWidth >= 768;
    if (!isDesktop) return undefined;

    if (!deckReady) {
      if (card === 'left') {
        return {
          transform: 'translate3d(64px, 24px, 0) rotate(0deg) scale(0.92)',
          opacity: 0,
          zIndex: 10,
        };
      }
      if (card === 'right') {
        return {
          transform: 'translate3d(-64px, 24px, 0) rotate(0deg) scale(0.92)',
          opacity: 0,
          zIndex: 10,
        };
      }
      return {
        transform: 'translate3d(0, 20px, 0) rotate(0deg) scale(0.95)',
        opacity: 0,
        zIndex: 20,
      };
    }

    if (card === 'left') {
      if (hoveredCard === 'left') {
        return {
          transform: 'translate3d(-8px, -14px, 0) rotate(0deg) scale(1.045)',
          opacity: 1,
          zIndex: 30,
        };
      }
      if (hoveredCard === 'center') {
        return {
          transform: 'translate3d(-16px, 18px, 0) rotate(-3.5deg) scale(0.96)',
          opacity: 0.92,
          zIndex: 10,
        };
      }
      if (hoveredCard === 'right') {
        return {
          transform: 'translate3d(-20px, 20px, 0) rotate(-3.5deg) scale(0.95)',
          opacity: 0.88,
          zIndex: 10,
        };
      }
      return {
        transform: 'translate3d(6px, 16px, 0) rotate(-2.5deg) scale(0.96)',
        opacity: 1,
        zIndex: 10,
      };
    }

    if (card === 'center') {
      if (hoveredCard === 'center') {
        return {
          transform: 'translate3d(0, -10px, 0) rotate(0deg) scale(1.06)',
          opacity: 1,
          zIndex: 30,
        };
      }
      if (hoveredCard === 'left') {
        return {
          transform: 'translate3d(14px, 4px, 0) rotate(0.75deg) scale(0.99)',
          opacity: 0.94,
          zIndex: 20,
        };
      }
      if (hoveredCard === 'right') {
        return {
          transform: 'translate3d(-14px, 4px, 0) rotate(-0.75deg) scale(0.99)',
          opacity: 0.94,
          zIndex: 20,
        };
      }
      return {
        transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1.03)',
        opacity: 1,
        zIndex: 20,
      };
    }

    // Right card
    if (hoveredCard === 'right') {
      return {
        transform: 'translate3d(8px, -14px, 0) rotate(0deg) scale(1.045)',
        opacity: 1,
        zIndex: 30,
      };
    }
    if (hoveredCard === 'center') {
      return {
        transform: 'translate3d(16px, 18px, 0) rotate(3.5deg) scale(0.96)',
        opacity: 0.92,
        zIndex: 10,
      };
    }
    if (hoveredCard === 'left') {
      return {
        transform: 'translate3d(20px, 20px, 0) rotate(3.5deg) scale(0.95)',
        opacity: 0.88,
        zIndex: 10,
      };
    }
    return {
      transform: 'translate3d(-6px, 16px, 0) rotate(2.5deg) scale(0.96)',
      opacity: 1,
      zIndex: 10,
    };
  };

  // Re-evaluate desktop transforms on resize so switching mobile <-> desktop never freezes inline style
  const [, setTick] = useState(0);
  useEffect(() => {
    const onResize = () => setTick((n) => n + 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <div
      ref={pageRef}
      className="relative flex min-h-[calc(100vh-4rem)] flex-col overflow-x-clip bg-[#f8faf9]"
    >
      {/* Dynamic Cursor-Reactive Verification Grid & System Telemetry Background */}
      <InteractiveGridBg containerRef={pageRef} />

      {/* Centered Hero Copy */}
      <section className="relative z-10 mx-auto max-w-4xl px-4 pb-8 pt-14 text-center sm:px-6 sm:pb-12 sm:pt-20">
        <h1 className="bc-hero-rise text-[40px] font-bold leading-[1.06] tracking-[-0.03em] text-[#052e16] sm:text-[56px] lg:text-[64px]">
          {t.landing.headline}
        </h1>

        <p className="bc-hero-rise bc-delay-1 mx-auto mt-5 max-w-2xl text-[16px] leading-[1.6] text-[#475569] sm:text-[18px]">
          {t.landing.subhead}
        </p>

        <div className="bc-hero-rise bc-delay-2 mt-8 flex flex-col items-center justify-center gap-4">
          <Link
            to="/candidate/task"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#064e3b] px-7 text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(6,78,59,0.45)] transition-[background-color,transform,box-shadow] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:bg-[#052e16] hover:shadow-[0_14px_28px_-8px_rgba(6,78,59,0.5)] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]/40 focus-visible:ring-offset-2"
          >
            <span>{t.landing.ctaStart}</span>
          </Link>

          <Link
            to="/recruiter/comparison"
            className="group inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-sm font-medium text-[#064e3b] transition-colors duration-150 hover:text-[#052e16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]/40"
          >
            <span>{t.landing.ctaCompare}</span>
            <ArrowRight
              className="h-4 w-4 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1"
              strokeWidth={1.75}
            />
          </Link>
        </div>
      </section>

      {/* Seamless Interactive 3-Card Modular Deck */}
      <section
        aria-label="Platform highlights"
        className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pb-24"
        onMouseLeave={() => setHoveredCard(null)}
      >
        <div className="flex flex-col items-stretch gap-5 md:flex-row md:items-stretch md:justify-center md:gap-0">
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
              badgeClass="bg-blue-50 text-blue-800 ring-1 ring-blue-200/80"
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

          {/* Center Card — Candidate BC-101 (Prominent) */}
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
              badgeClass="bg-emerald-50 text-[#064e3b] ring-1 ring-emerald-200"
              badgeDot
              title={center.title}
              note={center.collegeNote}
              subtitle={center.subtitle}
              pills={center.pills}
              action={center.action}
              featured
            >
              <div className="rounded-xl border border-emerald-950/[0.07] bg-[#f8faf9] p-3">
                {/* 5/5 Discrete Test Matrix + Score Readout */}
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1" aria-label="5 of 5 tests passed">
                    {[0, 1, 2, 3, 4].map((n) => (
                      <span
                        key={n}
                        className="inline-flex h-4 w-4 items-center justify-center rounded-[5px] bg-[#064e3b] text-white"
                      >
                        <Check className="h-2.5 w-2.5" strokeWidth={2.5} aria-hidden="true" />
                      </span>
                    ))}
                  </div>
                  <span className="font-mono-tabular font-semibold text-[#064e3b]">
                    {center.metaValue}
                  </span>
                </div>

                {/* Progress Bar with 75 Cutoff Tick */}
                <div className="relative mt-2.5 h-1.5 w-full overflow-visible rounded-full bg-emerald-950/10">
                  <div
                    className="h-full rounded-full bg-[#064e3b]"
                    style={{ width: '92%' }}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 left-3/4 h-2.5 w-[1.5px] bg-slate-500/70"
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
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
              badgeClass="bg-slate-100 text-slate-700 ring-1 ring-slate-200/80"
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
    </div>
  );
}
