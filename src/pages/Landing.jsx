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

function ComparisonSlot({
  fromLabel,
  fromValue,
  toLabel,
  toValue,
  accentTo = false,
}) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] p-2.5 dark:border-[#222226] dark:bg-[#111113]">
      <div className="min-w-0">
        <span className="block truncate text-[11px] text-[#64748B] dark:text-[#8A8A93]">
          {fromLabel}
        </span>
        <span className="font-mono-tabular block truncate text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]">
          {fromValue}
        </span>
      </div>
      <ArrowRight
        className="h-3.5 w-3.5 shrink-0 text-[#64748B] dark:text-[#8A8A93]"
        strokeWidth={1.5}
        aria-hidden="true"
      />
      <div className="min-w-0 text-right">
        <span className="block truncate text-[11px] text-[#64748B] dark:text-[#8A8A93]">
          {toLabel}
        </span>
        <span
          className={`font-mono-tabular block truncate text-xs font-medium ${
            accentTo
              ? 'text-[#059669] dark:text-[#10B981]'
              : 'text-[#18181B] dark:text-[#F4F4F5]'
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
    const id = window.setTimeout(() => setDeckReady(true), 140);
    return () => window.clearTimeout(id);
  }, []);

  // Re-evaluate transforms on viewport resize so desktop <-> mobile stays clean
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
          transform: 'translate3d(56px, 20px, 0) rotate(0deg) scale(0.93)',
          opacity: 0,
          zIndex: 10,
        };
      }
      if (card === 'right') {
        return {
          transform: 'translate3d(-56px, 20px, 0) rotate(0deg) scale(0.93)',
          opacity: 0,
          zIndex: 10,
        };
      }
      return {
        transform: 'translate3d(0, 16px, 0) rotate(0deg) scale(0.96)',
        opacity: 0,
        zIndex: 20,
      };
    }

    if (card === 'left') {
      if (hoveredCard === 'left') {
        return {
          transform: 'translate3d(-8px, -12px, 0) rotate(0deg) scale(1.04)',
          opacity: 1,
          zIndex: 30,
        };
      }
      if (hoveredCard === 'center') {
        return {
          transform: 'translate3d(-14px, 16px, 0) rotate(-3deg) scale(0.96)',
          opacity: 0.92,
          zIndex: 10,
        };
      }
      if (hoveredCard === 'right') {
        return {
          transform: 'translate3d(-18px, 18px, 0) rotate(-3deg) scale(0.95)',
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
          transform: 'translate3d(0, -10px, 0) rotate(0deg) scale(1.05)',
          opacity: 1,
          zIndex: 30,
        };
      }
      if (hoveredCard === 'left') {
        return {
          transform: 'translate3d(12px, 4px, 0) rotate(0.6deg) scale(0.99)',
          opacity: 0.94,
          zIndex: 20,
        };
      }
      if (hoveredCard === 'right') {
        return {
          transform: 'translate3d(-12px, 4px, 0) rotate(-0.6deg) scale(0.99)',
          opacity: 0.94,
          zIndex: 20,
        };
      }
      return {
        transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1.025)',
        opacity: 1,
        zIndex: 20,
      };
    }

    if (hoveredCard === 'right') {
      return {
        transform: 'translate3d(8px, -12px, 0) rotate(0deg) scale(1.04)',
        opacity: 1,
        zIndex: 30,
      };
    }
    if (hoveredCard === 'center') {
      return {
        transform: 'translate3d(14px, 16px, 0) rotate(3deg) scale(0.96)',
        opacity: 0.92,
        zIndex: 10,
      };
    }
    if (hoveredCard === 'left') {
      return {
        transform: 'translate3d(18px, 18px, 0) rotate(3deg) scale(0.95)',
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

  return (
    <div
      ref={pageRef}
      className="relative flex min-h-[calc(100vh-4rem)] flex-col overflow-x-clip bg-[#F6F6F7] dark:bg-[#0A0A0B]"
    >
      {/* Calm hairline architectural grid matching new light/dark palette */}
      <InteractiveGridBg containerRef={pageRef} />

      {/* Centered Original Hero Copy */}
      <section className="relative z-10 mx-auto max-w-4xl px-4 pb-8 pt-14 text-center sm:px-6 sm:pb-12 sm:pt-20">
        <h1 className="bc-enter text-[40px] font-medium leading-[1.06] tracking-[-0.03em] text-[#18181B] sm:text-[56px] lg:text-[64px] dark:text-[#F4F4F5]">
          {t.landing.headline}
        </h1>

        <p className="bc-enter bc-delay-1 mx-auto mt-5 max-w-2xl text-[16px] leading-[1.6] text-[#64748B] sm:text-[18px] dark:text-[#8A8A93]">
          {t.landing.subhead}
        </p>

        <div className="bc-enter bc-delay-2 mt-8 flex flex-col items-center justify-center gap-4">
          <Link
            to="/candidate/task"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#18181B] px-7 text-sm font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#27272A] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 focus-visible:ring-offset-2 dark:bg-[#F4F4F5] dark:text-[#0A0A0B] dark:hover:bg-white dark:focus-visible:ring-[#10B981]/50 dark:focus-visible:ring-offset-[#0A0A0B]"
          >
            <span>{t.landing.ctaStart}</span>
          </Link>

          <Link
            to="/recruiter/comparison"
            className="group inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-sm font-medium text-[#64748B] transition-colors duration-150 hover:text-[#18181B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 dark:text-[#8A8A93] dark:hover:text-[#F4F4F5]"
          >
            <span>{t.landing.ctaCompare}</span>
            <ArrowRight
              className="h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </Link>
        </div>
      </section>

      {/* Interactive Fanned 3-Card Modular Deck */}
      <section
        aria-label="Platform highlights"
        className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pb-20"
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
              dotColor="bg-[#0284C7] dark:bg-[#38BDF8]"
              badgeClass="border-[#0284C7]/25 bg-[#0284C7]/10 text-[#0369A1] dark:border-[#38BDF8]/25 dark:bg-[#38BDF8]/10 dark:text-[#7DD3FC]"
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
              dotColor="bg-[#059669] dark:bg-[#10B981]"
              badgeClass="border-[#059669]/25 bg-[#059669]/10 text-[#047857] dark:border-[#10B981]/25 dark:bg-[#10B981]/10 dark:text-[#34D399]"
              title={center.title}
              note={center.collegeNote}
              subtitle={center.subtitle}
              pills={center.pills}
              action={center.action}
              featured
            >
              <div className="rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] p-3 dark:border-[#222226] dark:bg-[#111113]">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div
                    className="flex items-center gap-1"
                    aria-label="5 of 5 tests passed"
                  >
                    {[0, 1, 2, 3, 4].map((n) => (
                      <span
                        key={n}
                        className="inline-flex h-4 w-4 items-center justify-center rounded-[4px] bg-[#059669] text-white dark:bg-[#10B981] dark:text-[#0A0A0B]"
                      >
                        <Check className="h-2.5 w-2.5" strokeWidth={2.5} aria-hidden="true" />
                      </span>
                    ))}
                  </div>
                  <span className="font-mono-tabular font-medium text-[#059669] dark:text-[#10B981]">
                    {center.metaValue}
                  </span>
                </div>

                <div className="relative mt-2.5 h-1.5 w-full overflow-visible rounded-full bg-[#E4E4E7] dark:bg-[#222226]">
                  <div
                    className="h-full rounded-full bg-[#059669] dark:bg-[#10B981]"
                    style={{ width: '92%' }}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 left-3/4 h-2.5 w-px bg-[#64748B] dark:bg-[#8A8A93]"
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#8A8A93]">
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
              dotColor="bg-[#D97706] dark:bg-[#F59E0B]"
              badgeClass="border-[#E4E4E7] bg-white text-[#64748B] dark:border-[#26262C] dark:bg-[#1A1A1F] dark:text-[#8A8A93]"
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
