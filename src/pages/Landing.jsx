import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ShieldCheck,
  Code2,
  Database,
  KeyRound,
  Mic,
  Terminal,
  EyeOff,
  Gauge,
  Fingerprint,
} from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import { useAuth } from '../context/AuthContext';
import DeckCard from '../components/DeckCard';
import InteractiveGridBg from '../components/InteractiveGridBg';
import Footer from '../components/Footer';
import TypewriterHeadline from '../components/TypewriterHeadline';

function ComparisonSlot({ fromLabel, fromValue, toLabel, toValue }) {
  return (
    <div className="lg-well grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg p-3">
      <div className="min-w-0">
        <span className="block truncate text-[11px] text-[#575757] dark:text-[#7a7a7a]">
          {fromLabel}
        </span>
        <span className="font-mono-tabular block truncate text-xs font-semibold text-[#343434] dark:text-[#a7a7a7]">
          {fromValue}
        </span>
      </div>
      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#696969] dark:text-[#696969]" strokeWidth={1.6} aria-hidden="true" />
      <div className="min-w-0 text-right">
        <span className="block truncate text-[11px] text-[#575757] dark:text-[#7a7a7a]">
          {toLabel}
        </span>
        <span className="font-mono-tabular block truncate text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">
          {toValue}
        </span>
      </div>
    </div>
  );
}

const PREVIEW_BADGE_STYLES = {
  emerald: 'border-[#f39f7e] bg-[#fbdfd4] text-[#97350e] dark:border-[#97350e] dark:bg-[#321205] dark:text-[#f7bfa9]',
  rose: 'border-[#e0dcd4] bg-[#f5f3f1] text-[#6a655e] dark:border-[#34312e] dark:bg-[#161615] dark:text-[#928c84]',
  sky: 'border-[#ccc5b9] bg-[#eae8e3] text-[#403d39] dark:border-[#6a655e] dark:bg-[#272523] dark:text-[#dbd9d6]',
};

const PREVIEW_DOT_STYLES = {
  emerald: 'bg-[#eb5e28] dark:bg-[#ef7f53]',
  rose: 'bg-[#ab9f8b] dark:bg-[#6a655e]',
  sky: 'bg-[#6a655e] dark:bg-[#ccc5b9]',
};

export default function Landing() {
  const { t, lang } = useI18n();
  const { session } = useAuth();
  const isCandidate = session?.role === 'candidate';
  const isRecruiter = session?.role === 'recruiter';
  const isReviewer = session?.role === 'reviewer' || session?.role === 'admin';
  const activeDeck = isCandidate ? t.landing.candidateDeck : t.landing.deck;
  const { left, center, right } = activeDeck;
  const { chips, howItWorks, demoPreview, constraints } = t.landing;
  const heroRef = useRef(null);
  const [hoveredCard, setHoveredCard] = useState(null);
  const [deckReady, setDeckReady] = useState(false);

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
    { label: chips.pii, Icon: ShieldCheck, dot: 'bg-[#eb5e28]', anim: 'bc-float-a', delay: '0s' },
    { label: chips.sync, Icon: Database, dot: 'bg-[#6a655e] dark:bg-[#ccc5b9]', anim: 'bc-float-b', delay: '1.1s' },
    { label: chips.jws, Icon: KeyRound, dot: 'bg-[#ca4713] dark:bg-[#f39f7e]', anim: 'bc-float-c', delay: '0.6s' },
    { label: chips.viva, Icon: Mic, dot: 'bg-[#eb5e28]', anim: 'bc-float-a', delay: '1.7s' },
    { label: chips.sandbox, Icon: Terminal, dot: 'bg-[#ab9f8b] dark:bg-[#928c84]', anim: 'bc-float-b', delay: '2.2s' },
  ];

  const constraintIcons = [EyeOff, Gauge, Fingerprint];

  const getSlotStyle = (card) => {
    const isDesktop = typeof window === 'undefined' ? true : window.innerWidth >= 768;
    if (!isDesktop) return undefined;
    if (!deckReady) {
      if (card === 'left') return { transform: 'translate3d(48px, 18px, 0) rotate(0deg) scale(0.94)', opacity: 0, zIndex: 10 };
      if (card === 'right') return { transform: 'translate3d(-48px, 18px, 0) rotate(0deg) scale(0.94)', opacity: 0, zIndex: 10 };
      return { transform: 'translate3d(0, 14px, 0) rotate(0deg) scale(0.97)', opacity: 0, zIndex: 20 };
    }
    // Keep all cards 100% opaque on hover so dark-mode background grid never bleeds through.
    if (card === 'left') {
      if (hoveredCard === 'left') return { transform: 'translate3d(-10px, -10px, 0) rotate(0deg) scale(1.035)', opacity: 1, zIndex: 30 };
      if (hoveredCard === 'center') return { transform: 'translate3d(-12px, 14px, 0) rotate(-2.5deg) scale(0.965)', opacity: 1, zIndex: 10 };
      if (hoveredCard === 'right') return { transform: 'translate3d(-14px, 16px, 0) rotate(-2.5deg) scale(0.96)', opacity: 1, zIndex: 10 };
      return { transform: 'translate3d(6px, 14px, 0) rotate(-2deg) scale(0.965)', opacity: 1, zIndex: 10 };
    }
    if (card === 'center') {
      if (hoveredCard === 'center') return { transform: 'translate3d(0, -10px, 0) rotate(0deg) scale(1.045)', opacity: 1, zIndex: 30 };
      if (hoveredCard === 'left') return { transform: 'translate3d(12px, 4px, 0) rotate(0.5deg) scale(0.99)', opacity: 1, zIndex: 20 };
      if (hoveredCard === 'right') return { transform: 'translate3d(-12px, 4px, 0) rotate(-0.5deg) scale(0.99)', opacity: 1, zIndex: 20 };
      return { transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1.02)', opacity: 1, zIndex: 20 };
    }
    if (hoveredCard === 'right') return { transform: 'translate3d(10px, -10px, 0) rotate(0deg) scale(1.035)', opacity: 1, zIndex: 30 };
    if (hoveredCard === 'center') return { transform: 'translate3d(12px, 14px, 0) rotate(2.5deg) scale(0.965)', opacity: 1, zIndex: 10 };
    if (hoveredCard === 'left') return { transform: 'translate3d(14px, 16px, 0) rotate(2.5deg) scale(0.96)', opacity: 1, zIndex: 10 };
    return { transform: 'translate3d(-6px, 14px, 0) rotate(2deg) scale(0.965)', opacity: 1, zIndex: 10 };
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <div ref={heroRef} className="relative overflow-x-clip">
        <InteractiveGridBg containerRef={heroRef} />

        <section className="relative z-10 mx-auto max-w-4xl px-4 pb-8 pt-14 text-center sm:px-6 sm:pb-12 sm:pt-20">
          <TypewriterHeadline phrases={t.landing.headlinePhrases} fallback={t.landing.headline} />
          <p className="bc-enter bc-delay-1 mx-auto mt-5 max-w-2xl text-[16px] leading-[1.6] text-[#343434] sm:text-[18px] dark:text-[#a7a7a7]">
            {t.landing.subhead}
          </p>
          <div className="bc-enter bc-delay-2 mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
            {isRecruiter ? (
              <>
                <Link to="/recruiter/dashboard" className="lg-pill-primary inline-flex h-11 items-center justify-center gap-2 px-7 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#575757]">
                  <span>{t.shell.navItems.dashboard}</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
                <Link to="/recruiter/comparison" className="lg-pill group inline-flex h-11 items-center gap-1.5 px-6 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#575757]">
                  <span>{t.landing.ctaCompare}</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" strokeWidth={1.6} aria-hidden="true" />
                </Link>
              </>
            ) : isReviewer ? (
              <>
                <Link to="/reviewer/console" className="lg-pill-primary inline-flex h-11 items-center justify-center gap-2 px-7 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#575757]">
                  <span>{t.shell.navItems.reviewer}</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
                <Link to="/verify" className="lg-pill group inline-flex h-11 items-center gap-1.5 px-6 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#575757]">
                  <span>{t.shell.navItems.verify}</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" strokeWidth={1.6} aria-hidden="true" />
                </Link>
              </>
            ) : (
              <>
                <Link to={isRecruiter ? '/recruiter/dashboard' : isReviewer ? '/reviewer/console' : '/candidate/dashboard'} className="lg-pill-primary inline-flex h-11 items-center justify-center gap-2 px-7 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#575757]">
                  <span>{isCandidate ? t.shell.navItems.candidateDashboard : t.landing.ctaStart}</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
                <Link to={isCandidate ? '/profile' : '/verify'} className="lg-pill group inline-flex h-11 items-center gap-1.5 px-6 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#575757]">
                  <span>{isCandidate ? t.shell.navItems.profile : t.shell.navItems.verify}</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" strokeWidth={1.6} aria-hidden="true" />
                </Link>
              </>
            )}
          </div>
          {!session && (
            <p className="mt-4 text-sm text-[#575757] dark:text-[#b6b2ad]">
              {lang === 'hi' ? 'भर्तीकर्ता या समीक्षक हैं?' : 'Recruiter or reviewer?'}{' '}
              <Link to="/login" className="font-semibold text-[#b83c0c] underline underline-offset-4 dark:text-[#ef7f53]">{t.shell.signIn}</Link>
            </p>
          )}
          <div aria-hidden="true" className="pointer-events-none mx-auto mt-8 hidden max-w-4xl flex-wrap justify-center gap-x-3 gap-y-5 xl:flex">
            {floatingChips.map(({ label, Icon, dot, anim, delay }) => (
              <span key={label} style={{ animationDelay: delay }} className={`${anim} lg-pill inline-flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium`}>
                <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
                <Icon className="h-4 w-4 opacity-75" strokeWidth={1.6} />
                <span className="whitespace-nowrap">{label}</span>
              </span>
            ))}
          </div>
        </section>

        <section aria-label="Platform highlights" className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-20 pt-6 sm:px-6 sm:pb-24" onMouseLeave={() => setHoveredCard(null)}>
          <div className="flex flex-col items-stretch gap-5 md:flex-row md:items-stretch md:justify-center md:gap-0">
            <div className="bc-deck-slot order-2 md:relative md:order-1 md:w-[32%] md:-mr-4" style={getSlotStyle('left')} onMouseEnter={() => setHoveredCard('left')} onFocus={() => setHoveredCard('left')} onBlur={() => setHoveredCard(null)}>
              <DeckCard
                to={isCandidate ? '/profile' : isRecruiter ? '/verify' : isReviewer ? '/reviewer/console' : '/candidate/workspace'}
                Icon={Code2}
                moduleLabel={left.moduleLabel}
                badgeText={left.tag}
                accent="sky"
                title={left.title}
                subtitle={left.subtitle}
                pills={left.pills}
                action={isRecruiter ? t.shell.navItems.verify : isReviewer ? t.shell.navItems.reviewer : left.action}
              >
                <ComparisonSlot fromLabel={left.fromLabel} fromValue={left.fromValue} toLabel={left.toLabel} toValue={left.toValue} />
              </DeckCard>
            </div>

            <div className="bc-deck-slot order-1 md:relative md:order-2 md:w-[38%]" style={getSlotStyle('center')} onMouseEnter={() => setHoveredCard('center')} onFocus={() => setHoveredCard('center')} onBlur={() => setHoveredCard(null)}>
              <DeckCard
                to={isRecruiter ? '/recruiter/dashboard' : isReviewer ? '/reviewer/console' : '/candidate/task'}
                Icon={ShieldCheck}
                moduleLabel={center.moduleLabel}
                badgeText={center.tag}
                accent="emerald"
                title={center.title}
                note={center.collegeNote}
                subtitle={center.subtitle}
                pills={center.pills}
                action={isRecruiter ? t.shell.navItems.dashboard : isReviewer ? t.shell.navItems.reviewer : center.action}
                featured
              >
                <div className="lg-well rounded-lg p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1" aria-label={lang === 'hi' ? '5 में से 5 स्वचालित जांच' : '5 automated unit checks'}>
                      {[0, 1, 2, 3, 4].map((n) => (
                        <span key={n} className="inline-flex h-4 w-4 items-center justify-center rounded-[4px] bg-[#eb5e28] text-[#fffcf2]">
                          <Check className="h-2.5 w-2.5" strokeWidth={2.5} aria-hidden="true" />
                        </span>
                      ))}
                    </div>
                    <span className="font-mono-tabular font-semibold text-[#252422] dark:text-[#fffcf2]">{center.metaValue}</span>
                  </div>
                  <div className="relative mt-2.5 h-1.5 w-full overflow-visible rounded-full bg-[#e0dcd4] dark:bg-[#34312e]">
                    <div className="h-full rounded-full bg-[#eb5e28]" style={{ width: '70%' }} />
                    <span aria-hidden="true" className="absolute -top-0.5 left-[70%] h-2.5 w-px bg-[#6a655e] dark:bg-[#928c84]" />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#575757] dark:text-[#7a7a7a]">
                    <span>{center.metaLabel}</span>
                    <span className="font-mono-tabular font-medium">{center.cutoffLabel}</span>
                  </div>
                </div>
              </DeckCard>
            </div>

            <div className="bc-deck-slot order-3 md:relative md:order-3 md:w-[32%] md:-ml-4" style={getSlotStyle('right')} onMouseEnter={() => setHoveredCard('right')} onFocus={() => setHoveredCard('right')} onBlur={() => setHoveredCard(null)}>
              <DeckCard
                to={isCandidate ? '/candidate/proof-card' : isReviewer ? '/reviewer/console' : isRecruiter ? '/recruiter/reveal' : '/candidate/proof-card'}
                Icon={KeyRound}
                moduleLabel={right.moduleLabel}
                badgeText={right.tag}
                accent="amber"
                title={right.title}
                subtitle={right.subtitle}
                pills={right.pills}
                action={isReviewer ? t.shell.navItems.reviewer : isRecruiter ? t.shell.navItems.reveal : right.action}
              >
                <ComparisonSlot fromLabel={right.fromLabel} fromValue={right.fromValue} toLabel={right.toLabel} toValue={right.toValue} />
              </DeckCard>
            </div>
          </div>
        </section>
      </div>

      <section className="border-t border-[#e0dcd4] py-16 sm:py-20 dark:border-[#272523]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="font-mono-tabular text-xs font-semibold text-[#575757] dark:text-[#8f8f8f]">{howItWorks.eyebrow}</p>
            <h2 className="font-display mt-2 text-2xl font-semibold tracking-[-0.025em] text-[#000000] sm:text-3xl dark:text-[#e4e4e4]">{howItWorks.title}</h2>
            <p className="font-serif-note mt-2 text-[15px] leading-relaxed text-[#343434] dark:text-[#a7a7a7]">{howItWorks.subhead}</p>
          </div>
          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {howItWorks.steps.map((step, idx) => (
              <div key={step.num} className="lg-card group relative flex flex-col rounded-xl p-5 transition-transform duration-200 hover:-translate-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="lg-well font-mono-tabular inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-semibold text-[#000000] dark:text-[#e4e4e4]">{step.num}</span>
                  {idx < howItWorks.steps.length - 1 && <ArrowRight className="hidden h-3.5 w-3.5 text-[#7a7a7a] lg:block" strokeWidth={1.6} aria-hidden="true" />}
                </div>
                <h3 className="font-display mt-4 text-[15px] font-semibold text-[#000000] dark:text-[#e4e4e4]">{step.title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-[#464646] dark:text-[#8f8f8f]">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {!isReviewer && (
        <section className="border-t border-[#e0dcd4] py-16 sm:py-20 dark:border-[#272523]">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="lg-card overflow-hidden rounded-2xl">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e0dcd4] bg-[#f5f3f1] px-6 py-5 dark:border-[#34312e] dark:bg-[#161615]">
                <div>
                  <p className="font-mono-tabular text-xs font-semibold text-[#575757] dark:text-[#8f8f8f]">{demoPreview.eyebrow}</p>
                  <h2 className="font-display mt-1.5 text-xl font-semibold tracking-[-0.02em] text-[#000000] sm:text-2xl dark:text-[#e4e4e4]">{demoPreview.title}</h2>
                  <p className="mt-1 text-xs text-[#575757] dark:text-[#7a7a7a]">{demoPreview.role}</p>
                </div>
                <Link to={isRecruiter ? '/recruiter/dashboard' : isCandidate ? '/candidate/dashboard' : '/candidate/task'} className="lg-pill-dark group inline-flex h-9 shrink-0 items-center gap-1.5 px-5 text-xs font-semibold">
                  <span>{isRecruiter ? t.shell.navItems.dashboard : demoPreview.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
              <div className="divide-y divide-[#e0dcd4] dark:divide-[#34312e]">
                {demoPreview.rows.map((row) => (
                  <div key={row.id} className="flex flex-col justify-between gap-3 px-6 py-4 transition-colors hover:bg-[#f5f3f1]/80 sm:flex-row sm:items-center dark:hover:bg-[#252422]">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="lg-well font-mono-tabular inline-flex h-7 items-center rounded-full px-3 text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">{row.id}</span>
                      <span className="text-[13px] text-[#343434] dark:text-[#a7a7a7]">{row.college}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                      <span className="font-mono-tabular text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">{row.meta}</span>
                      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${PREVIEW_BADGE_STYLES[row.tone]}`}>
                        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${PREVIEW_DOT_STYLES[row.tone]}`} aria-hidden="true" />
                        <span>{row.badge}</span>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="border-t border-[#e0dcd4] py-16 sm:py-20 dark:border-[#272523]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-8">
            <p className="font-mono-tabular text-xs font-semibold text-[#575757] dark:text-[#7a7a7a]">{constraints.eyebrow}</p>
            <h2 className="font-display mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-[#000000] dark:text-[#e4e4e4]">{constraints.title}</h2>
          </div>
          <div className="lg-card grid grid-cols-1 divide-y divide-[#e0dcd4] overflow-hidden rounded-2xl md:grid-cols-3 md:divide-x md:divide-y-0 dark:divide-[#34312e]">
            {constraints.items.map((item, idx) => {
              const Icon = constraintIcons[idx] || ShieldCheck;
              return (
                <div key={item.title} className="flex flex-col p-6">
                  <div className="flex items-center justify-between gap-2">
                    <span className="lg-pill inline-flex h-9 w-9 items-center justify-center"><Icon className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" /></span>
                    <span className="lg-well font-mono-tabular rounded-full px-2.5 py-0.5 text-[11px] font-medium text-[#343434] dark:text-[#a7a7a7]">{item.stat}</span>
                  </div>
                  <h3 className="font-display mt-4 text-[15px] font-semibold text-[#000000] dark:text-[#e4e4e4]">{item.title}</h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-[#464646] dark:text-[#8f8f8f]">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
