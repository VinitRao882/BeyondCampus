import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ShieldCheck,
  ClipboardCheck,
  Lock,
  Database,
  KeyRound,
  Mic,
  Terminal,
  EyeOff,
  Gauge,
  Fingerprint,
} from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import DeckCard from '../components/DeckCard';
import InteractiveGridBg from '../components/InteractiveGridBg';
import Footer from '../components/Footer';
import TypewriterHeadline from '../components/TypewriterHeadline';

const SLOT_ACCENTS = {
  emerald: {
    box: 'border-[#059669]/20 bg-[#ECFDF5]/60 dark:border-[#10B981]/25 dark:bg-[#0B221A]/80',
    toText: 'text-[#047857] dark:text-[#34D399]',
  },
  sky: {
    box: 'border-[#0284C7]/20 bg-[#F0F9FF]/70 dark:border-[#38BDF8]/25 dark:bg-[#0C2132]/80',
    toText: 'text-[#0369A1] dark:text-[#7DD3FC]',
  },
  amber: {
    box: 'border-[#D97706]/20 bg-[#FFFBEB]/70 dark:border-[#F59E0B]/25 dark:bg-[#291E0B]/80',
    toText: 'text-[#B45309] dark:text-[#FCD34D]',
  },
};

function ComparisonSlot({
  fromLabel,
  fromValue,
  toLabel,
  toValue,
  accent = 'emerald',
}) {
  const styles = SLOT_ACCENTS[accent] || SLOT_ACCENTS.emerald;
  return (
    <div
      className={`grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg border p-3 ${styles.box}`}
    >
      <div className="min-w-0">
        <span className="block truncate text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
          {fromLabel}
        </span>
        <span className="font-mono-tabular block truncate text-xs font-semibold text-[#09090B] dark:text-[#FAFAFA]">
          {fromValue}
        </span>
      </div>
      <ArrowRight
        className="h-3.5 w-3.5 shrink-0 text-[#64748B] dark:text-[#8A8A93]"
        strokeWidth={1.6}
        aria-hidden="true"
      />
      <div className="min-w-0 text-right">
        <span className="block truncate text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
          {toLabel}
        </span>
        <span
          className={`font-mono-tabular block truncate text-xs font-semibold ${styles.toText}`}
        >
          {toValue}
        </span>
      </div>
    </div>
  );
}

const PREVIEW_BADGE_STYLES = {
  emerald:
    'border-[#059669]/25 bg-[#059669]/10 text-[#047857] dark:border-[#10B981]/25 dark:bg-[#10B981]/10 dark:text-[#34D399]',
  rose:
    'border-[#E11D48]/25 bg-[#E11D48]/10 text-[#BE123C] dark:border-[#F43F5E]/25 dark:bg-[#F43F5E]/10 dark:text-[#FDA4AF]',
  sky:
    'border-[#0284C7]/25 bg-[#0284C7]/10 text-[#0369A1] dark:border-[#38BDF8]/25 dark:bg-[#38BDF8]/10 dark:text-[#7DD3FC]',
};

const PREVIEW_DOT_STYLES = {
  emerald: 'bg-[#059669] dark:bg-[#10B981]',
  rose: 'bg-[#E11D48] dark:bg-[#F43F5E]',
  sky: 'bg-[#0284C7] dark:bg-[#38BDF8]',
};

export default function Landing() {
  const { t } = useI18n();
  const { left, center, right } = t.landing.deck;
  const { chips, howItWorks, demoPreview, constraints } = t.landing;
  const heroRef = useRef(null);
  const [hoveredCard, setHoveredCard] = useState(null);
  const [deckReady, setDeckReady] = useState(false);

  // Let headline lead first, then fan the 3 cards smoothly outward from center
  useEffect(() => {
    const id = window.setTimeout(() => setDeckReady(true), 140);
    return () => window.clearTimeout(id);
  }, []);

  const [, setResizeTick] = useState(0);
  useEffect(() => {
    const onResize = () => setResizeTick((n) => n + 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const floatingChips = [
    {
      label: chips.pii,
      Icon: ShieldCheck,
      dot: 'bg-[#059669] dark:bg-[#10B981]',
      pos: 'left-[3.5%] top-[12%]',
      anim: 'bc-float-a',
      delay: '0s',
    },
    {
      label: chips.sync,
      Icon: Database,
      dot: 'bg-[#0284C7] dark:bg-[#38BDF8]',
      pos: 'right-[3.5%] top-[13%]',
      anim: 'bc-float-b',
      delay: '1.1s',
    },
    {
      label: chips.jws,
      Icon: KeyRound,
      dot: 'bg-[#D97706] dark:bg-[#F59E0B]',
      pos: 'left-[2%] top-[53%]',
      anim: 'bc-float-c',
      delay: '0.6s',
    },
    {
      label: chips.viva,
      Icon: Mic,
      dot: 'bg-[#059669] dark:bg-[#10B981]',
      pos: 'right-[2%] top-[52%]',
      anim: 'bc-float-a',
      delay: '1.7s',
    },
    {
      label: chips.sandbox,
      Icon: Terminal,
      dot: 'bg-[#64748B] dark:bg-[#8A8A93]',
      pos: 'right-[5%] bottom-[8%]',
      anim: 'bc-float-b',
      delay: '2.2s',
    },
  ];

  const constraintIcons = [EyeOff, Gauge, Fingerprint];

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
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      {/* Hero + Fanned 3-Card Deck with Hairline Grid & Floating Liquid Glass Proof Chips */}
      <div ref={heroRef} className="relative overflow-x-clip">
        <InteractiveGridBg containerRef={heroRef} />

        {/* Subtle Floating Domain Chips (xl+ outer margins only so layout never overlaps) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 hidden overflow-hidden xl:block"
        >
          {floatingChips.map(({ label, Icon, dot, pos, anim, delay }) => (
            <span
              key={label}
              style={{ animationDelay: delay }}
              className={`${anim} lg-pill absolute ${pos} inline-flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium`}
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
              <Icon className="h-4 w-4 opacity-75" strokeWidth={1.6} />
              <span className="whitespace-nowrap">{label}</span>
            </span>
          ))}
        </div>

        {/* Centered Hero Copy with Dynamic Typewriter H1 */}
        <section className="relative z-10 mx-auto max-w-4xl px-4 pb-8 pt-14 text-center sm:px-6 sm:pb-12 sm:pt-20">
          <TypewriterHeadline
            phrases={t.landing.headlinePhrases}
            fallback={t.landing.headline}
          />

          <p className="bc-enter bc-delay-1 mx-auto mt-5 max-w-2xl text-[16px] leading-[1.6] text-[#3F3F46] sm:text-[18px] dark:text-[#C4C4CE]">
            {t.landing.subhead}
          </p>

          <div className="bc-enter bc-delay-2 mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
            <Link
              to="/candidate/task"
              className="lg-pill-primary inline-flex h-11 items-center justify-center gap-2 px-7 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40"
            >
              <span>{t.landing.ctaStart}</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>

            <Link
              to="/recruiter/comparison"
              className="lg-pill group inline-flex h-11 items-center gap-1.5 px-6 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40"
            >
              <span>{t.landing.ctaCompare}</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1"
                strokeWidth={1.6}
                aria-hidden="true"
              />
            </Link>
          </div>
        </section>

        {/* Interactive Fanned 3-Card Modular Deck */}
        <section
          aria-label="Platform highlights"
          className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-20 pt-6 sm:px-6 sm:pb-24"
          onMouseLeave={() => setHoveredCard(null)}
        >
          <div className="flex flex-col items-stretch gap-5 md:flex-row md:items-stretch md:justify-center md:gap-0">
            {/* Left Card — Reviewer Console (Sky Gradient) */}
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
                accent="sky"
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
                  accent="sky"
                />
              </DeckCard>
            </div>

            {/* Center Card — Candidate BC-101 (Emerald Gradient) */}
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
                accent="emerald"
                title={center.title}
                note={center.collegeNote}
                subtitle={center.subtitle}
                pills={center.pills}
                action={center.action}
                featured
              >
                <div className="rounded-lg border border-[#059669]/20 bg-[#ECFDF5]/60 p-3 dark:border-[#10B981]/25 dark:bg-[#0B221A]/80">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div
                      className="flex items-center gap-1"
                      aria-label="5 of 5 tests passed"
                    >
                      {[0, 1, 2, 3, 4].map((n) => (
                        <span
                          key={n}
                          className="inline-flex h-4 w-4 items-center justify-center rounded-[4px] bg-[#059669] text-white dark:bg-[#10B981] dark:text-[#052E16]"
                        >
                          <Check className="h-2.5 w-2.5" strokeWidth={2.5} aria-hidden="true" />
                        </span>
                      ))}
                    </div>
                    <span className="font-mono-tabular font-semibold text-[#047857] dark:text-[#34D399]">
                      {center.metaValue}
                    </span>
                  </div>

                  <div className="relative mt-2.5 h-1.5 w-full overflow-visible rounded-full bg-[#059669]/15 dark:bg-[#10B981]/20">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#059669] to-[#10B981]"
                      style={{ width: '92%' }}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 left-3/4 h-2.5 w-px bg-[#059669]/70 dark:bg-[#A7F3D0]/70"
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#065F46]/80 dark:text-[#A7F3D0]/80">
                    <span>{center.metaLabel}</span>
                    <span className="font-mono-tabular font-medium">{center.cutoffLabel}</span>
                  </div>
                </div>
              </DeckCard>
            </div>

            {/* Right Card — Recruiter Portal (Amber Gradient) */}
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
                accent="amber"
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
                  accent="amber"
                />
              </DeckCard>
            </div>
          </div>
        </section>
      </div>

      {/* Section 1: How BeyondCampus Works (4-Step Liquid Glass Strip) */}
      <section className="border-t border-black/[0.08] py-16 sm:py-20 dark:border-white/[0.08]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="font-mono-tabular text-xs font-semibold text-[#059669] dark:text-[#34D399]">
              {howItWorks.eyebrow}
            </p>
            <h2 className="font-display mt-2 text-2xl font-semibold tracking-[-0.025em] text-[#09090B] sm:text-3xl dark:text-[#FAFAFA]">
              {howItWorks.title}
            </h2>
            <p className="font-serif-note mt-2 text-[15px] leading-relaxed text-[#3F3F46] dark:text-[#C4C4CE]">
              {howItWorks.subhead}
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {howItWorks.steps.map((step, idx) => (
              <div
                key={step.num}
                className="lg-card group relative flex flex-col rounded-2xl p-5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="lg-well font-mono-tabular inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                    {step.num}
                  </span>
                  {idx < howItWorks.steps.length - 1 && (
                    <ArrowRight
                      className="hidden h-3.5 w-3.5 text-[#64748B]/60 lg:block dark:text-[#A1A1AA]/60"
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                  )}
                </div>
                <h3 className="font-display mt-4 text-[15px] font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                  {step.title}
                </h3>
                <p className="mt-2 text-[13px] leading-relaxed text-[#3F3F46] dark:text-[#C4C4CE]">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 2: Must-Show Demo Preview (Blind vs. Résumé Teaser) */}
      <section className="border-t border-black/[0.08] py-16 sm:py-20 dark:border-white/[0.08]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="lg-card overflow-hidden rounded-[22px]">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/[0.08] px-6 py-5 dark:border-white/[0.1]">
              <div>
                <p className="font-mono-tabular text-xs font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                  {demoPreview.eyebrow}
                </p>
                <h2 className="font-display mt-1.5 text-xl font-semibold tracking-[-0.02em] text-[#09090B] sm:text-2xl dark:text-[#FAFAFA]">
                  {demoPreview.title}
                </h2>
                <p className="mt-1 text-xs text-[#52525B] dark:text-[#A1A1AA]">
                  {demoPreview.role}
                </p>
              </div>

              <Link
                to="/recruiter/comparison"
                className="lg-pill-dark group inline-flex h-9 shrink-0 items-center gap-1.5 px-5 text-xs font-semibold"
              >
                <span>{demoPreview.cta}</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Link>
            </div>

            <div className="divide-y divide-black/[0.07] dark:divide-white/[0.08]">
              {demoPreview.rows.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-col justify-between gap-3 px-6 py-4 transition-colors hover:bg-white/40 sm:flex-row sm:items-center dark:hover:bg-white/[0.04]"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="lg-well font-mono-tabular inline-flex h-7 items-center rounded-full px-3 text-xs font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                      {row.id}
                    </span>
                    <span className="text-[13px] text-[#3F3F46] dark:text-[#C4C4CE]">
                      {row.college}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                    <span className="font-mono-tabular text-xs font-medium text-[#09090B] dark:text-[#FAFAFA]">
                      {row.meta}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap backdrop-blur-md ${PREVIEW_BADGE_STYLES[row.tone]}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${PREVIEW_DOT_STYLES[row.tone]}`}
                        aria-hidden="true"
                      />
                      <span>{row.badge}</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Built for Real Constraints (3-Column Liquid Glass Trust Strip) */}
      <section className="border-t border-black/[0.08] py-16 sm:py-20 dark:border-white/[0.08]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-8">
            <p className="font-mono-tabular text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA]">
              {constraints.eyebrow}
            </p>
            <h2 className="font-display mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-[#09090B] dark:text-[#FAFAFA]">
              {constraints.title}
            </h2>
          </div>

          <div className="lg-card grid grid-cols-1 divide-y divide-black/[0.07] overflow-hidden rounded-[22px] md:grid-cols-3 md:divide-x md:divide-y-0 dark:divide-white/[0.08]">
            {constraints.items.map((item, idx) => {
              const Icon = constraintIcons[idx] || ShieldCheck;
              return (
                <div key={item.title} className="flex flex-col p-6">
                  <div className="flex items-center justify-between gap-2">
                    <span className="lg-pill inline-flex h-9 w-9 items-center justify-center">
                      <Icon className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                    </span>
                    <span className="lg-well font-mono-tabular rounded-full px-2.5 py-0.5 text-[11px] font-medium text-[#3F3F46] dark:text-[#C4C4CE]">
                      {item.stat}
                    </span>
                  </div>
                  <h3 className="font-display mt-4 text-[15px] font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-[#3F3F46] dark:text-[#C4C4CE]">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Modular Footer */}
      <Footer />
    </div>
  );
}
