import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ShieldCheck,
  ClipboardCheck,
  Lock,
} from 'lucide-react';
import { useI18n } from '../hooks/useI18n';

function SkillPills({ pills, featured = false }) {
  return (
    <div className="mt-5 flex flex-wrap gap-2">
      {pills.map((pill) => (
        <span
          key={pill}
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${
            featured
              ? 'border-emerald-200 bg-emerald-50 text-[#064e3b]'
              : 'border-emerald-200/80 bg-[#f0fdf4] text-[#065f46]'
          }`}
        >
          <Check className="h-3 w-3 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>{pill}</span>
        </span>
      ))}
    </div>
  );
}

export default function Landing() {
  const { t } = useI18n();
  const { left, center, right } = t.landing.deck;

  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] flex-col overflow-x-clip bg-[#f8faf9]">
      {/* Soft Diffuse Mint Ambient Radial Glow (strictly behind card showcase) */}
      <div
        aria-hidden="true"
        className="bc-mint-glow bc-glow-drift pointer-events-none absolute inset-x-0 bottom-0 top-[26%] z-0"
      />

      {/* Centered Hero Copy */}
      <section className="relative z-10 mx-auto max-w-4xl px-4 pb-10 pt-14 text-center sm:px-6 sm:pb-14 sm:pt-20">
        <h1 className="bc-hero-rise text-[40px] font-bold leading-[1.06] tracking-[-0.03em] text-[#052e16] sm:text-[56px] lg:text-[64px]">
          {t.landing.headline}
        </h1>

        <p className="bc-hero-rise bc-delay-1 mx-auto mt-5 max-w-2xl text-[16px] leading-[1.6] text-[#475569] sm:text-[18px]">
          {t.landing.subhead}
        </p>

        <div className="bc-hero-rise bc-delay-2 mt-8 flex flex-col items-center justify-center gap-4">
          <Link
            to="/candidate/task"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#064e3b] px-7 text-sm font-semibold text-white shadow-[0_6px_18px_-6px_rgba(6,78,59,0.45)] transition-[background-color,transform,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:bg-[#052e16] hover:shadow-[0_12px_26px_-8px_rgba(6,78,59,0.5)] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]/40 focus-visible:ring-offset-2"
          >
            <span>{t.landing.ctaStart}</span>
          </Link>

          <Link
            to="/recruiter/comparison"
            className="group inline-flex items-center gap-1.5 text-sm font-medium text-[#064e3b] transition-colors duration-150 hover:text-[#052e16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]/40 rounded-md px-2 py-0.5"
          >
            <span>{t.landing.ctaCompare}</span>
            <ArrowRight
              className="h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1"
              strokeWidth={1.75}
            />
          </Link>
        </div>
      </section>

      {/* 3-Card Fanned / Floating Deck Showcase */}
      <section
        aria-label="Platform highlights"
        className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-16 pt-4 sm:px-6 sm:pb-24"
      >
        <div className="flex flex-col items-stretch gap-5 md:flex-row md:items-center md:justify-center md:gap-0">
          {/* Left Card — Reviewer Console (Tilted Left) */}
          <div className="bc-fan-left order-2 md:order-1 md:z-10 md:w-[32%] md:-mr-5 md:hover:z-30 md:focus-within:z-30">
            <Link
              to="/reviewer/console"
              className="group relative flex h-full flex-col rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-[0_12px_32px_-16px_rgba(6,78,59,0.16)] transition-[transform,box-shadow,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:-rotate-2 md:translate-y-4 hover:border-emerald-700/30 hover:shadow-[0_24px_48px_-16px_rgba(6,78,59,0.24)] md:hover:rotate-0 md:hover:-translate-y-3 md:hover:scale-[1.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]/40 md:focus-visible:rotate-0 md:focus-visible:-translate-y-3 md:focus-visible:scale-[1.06]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-950/[0.08] bg-emerald-50/70 text-[#064e3b]">
                  <ClipboardCheck className="h-5 w-5" strokeWidth={1.6} />
                </span>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-800 ring-1 ring-blue-200/80">
                  {left.tag}
                </span>
              </div>

              <h2 className="mt-4 text-[16px] font-semibold leading-snug text-[#052e16]">
                {left.title}
              </h2>
              <p className="mt-1 text-sm text-slate-600">{left.subtitle}</p>

              <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-900/[0.06] bg-[#f8faf9] px-3 py-2 text-xs">
                <span className="text-slate-500">{left.metaLabel}</span>
                <span className="font-mono-tabular font-medium text-slate-800">
                  {left.metaValue}
                </span>
              </div>

              <SkillPills pills={left.pills} />

              <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#064e3b]">
                <span>{left.action}</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1"
                  strokeWidth={1.75}
                />
              </span>
            </Link>
          </div>

          {/* Center Card — Candidate BC-101 (Elevated & Prominent) */}
          <div className="bc-fan-center order-1 md:order-2 md:z-20 md:w-[38%] md:hover:z-30 md:focus-within:z-30">
            <Link
              to="/candidate/task"
              className="group relative flex h-full flex-col rounded-2xl border border-emerald-800/20 bg-white p-6 shadow-[0_24px_56px_-18px_rgba(6,78,59,0.24)] transition-[transform,box-shadow,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:p-7 md:scale-105 hover:border-emerald-700/40 hover:shadow-[0_30px_64px_-18px_rgba(6,78,59,0.30)] md:hover:-translate-y-2 md:hover:scale-[1.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]/40 md:focus-visible:-translate-y-2 md:focus-visible:scale-[1.09]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#064e3b] text-white shadow-sm">
                  <ShieldCheck className="h-5 w-5" strokeWidth={1.6} />
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#064e3b] ring-1 ring-emerald-200">
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[#059669]"
                    aria-hidden="true"
                  />
                  {center.tag}
                </span>
              </div>

              <h2 className="mt-5 text-[18px] font-semibold leading-snug text-[#052e16] sm:text-[19px]">
                {center.title}
              </h2>
              <p className="mt-1 text-xs font-medium text-slate-500">
                {center.collegeNote}
              </p>
              <p className="mt-2 text-sm font-medium text-slate-700">
                {center.subtitle}
              </p>

              {/* Compact Verified Score Bar */}
              <div className="mt-4 rounded-xl border border-emerald-950/[0.06] bg-[#f8faf9] px-3.5 py-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">{center.metaLabel}</span>
                  <span className="font-mono-tabular font-semibold text-[#064e3b]">
                    {center.metaValue}
                  </span>
                </div>
                <div
                  className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-emerald-950/10"
                  aria-hidden="true"
                >
                  <div className="h-full w-[92%] rounded-full bg-[#064e3b]" />
                </div>
              </div>

              <SkillPills pills={center.pills} featured />

              <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#064e3b]">
                <span>{center.action}</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                  strokeWidth={1.75}
                />
              </span>
            </Link>
          </div>

          {/* Right Card — Recruiter Portal (Tilted Right) */}
          <div className="bc-fan-right order-3 md:order-3 md:z-10 md:w-[32%] md:-ml-5 md:hover:z-30 md:focus-within:z-30">
            <Link
              to="/recruiter/comparison"
              className="group relative flex h-full flex-col rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-[0_12px_32px_-16px_rgba(6,78,59,0.16)] transition-[transform,box-shadow,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:rotate-2 md:translate-y-4 hover:border-emerald-700/30 hover:shadow-[0_24px_48px_-16px_rgba(6,78,59,0.24)] md:hover:rotate-0 md:hover:-translate-y-3 md:hover:scale-[1.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]/40 md:focus-visible:rotate-0 md:focus-visible:-translate-y-3 md:focus-visible:scale-[1.06]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-950/[0.08] bg-emerald-50/70 text-[#064e3b]">
                  <Lock className="h-5 w-5" strokeWidth={1.6} />
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200/80">
                  {right.tag}
                </span>
              </div>

              <h2 className="mt-4 text-[16px] font-semibold leading-snug text-[#052e16]">
                {right.title}
              </h2>
              <p className="mt-1 text-sm text-slate-600">{right.subtitle}</p>

              <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-900/[0.06] bg-[#f8faf9] px-3 py-2 text-xs">
                <span className="text-slate-500">{right.metaLabel}</span>
                <span className="font-mono-tabular font-medium text-[#064e3b]">
                  {right.metaValue}
                </span>
              </div>

              <SkillPills pills={right.pills} />

              <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#064e3b]">
                <span>{right.action}</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1"
                  strokeWidth={1.75}
                />
              </span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
