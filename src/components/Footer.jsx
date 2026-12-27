import { Link } from 'react-router-dom';
import { ArrowUpRight, Globe, Moon, Sun } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import { useTheme } from '../context/ThemeContext';

export default function Footer() {
  const { lang, toggleLang, t } = useI18n();
  const { isDark, toggleTheme } = useTheme();
  const f = t.footer;

  const platformLinks = [
    { to: '/candidate/task', label: f.links.task },
    { to: '/candidate/viva', label: f.links.viva },
    { to: '/candidate/proof-card', label: f.links.proofCard },
    { to: '/reviewer/console', label: f.links.reviewer },
  ];

  const evaluationLinks = [
    { to: '/recruiter/dashboard', label: f.links.shortlist },
    { to: '/recruiter/comparison', label: f.links.demo },
    { to: '/recruiter/reveal', label: f.links.reveal },
  ];

  return (
    <footer className="relative z-10 border-t border-[#E4E4E7] bg-white dark:border-[#222226] dark:bg-[#111113]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12">
          {/* Left Column: Brand */}
          <div className="lg:col-span-4">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-md text-[#18181B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 dark:text-[#F4F4F5]"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 18 18"
                fill="none"
                aria-hidden="true"
                className="shrink-0"
              >
                <rect
                  x="1.5"
                  y="1.5"
                  width="15"
                  height="15"
                  rx="4"
                  className="stroke-[#18181B] dark:stroke-[#F4F4F5]"
                  strokeWidth="1.5"
                />
                <path
                  d="M5.5 9.2L7.9 11.6L12.5 6.7"
                  className="stroke-[#059669] dark:stroke-[#10B981]"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="text-[15px] font-semibold tracking-[-0.02em]">
                {t.brand}
              </span>
            </Link>

            <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-[#64748B] dark:text-[#8A8A93]">
              {t.tagline}.
            </p>

            <span className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#E4E4E7] bg-[#F6F6F7] px-2.5 py-1 text-[11px] font-medium text-[#64748B] dark:border-[#222226] dark:bg-[#141417] dark:text-[#8A8A93]">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[#059669] dark:bg-[#10B981]"
                aria-hidden="true"
              />
              <span>{f.pwaStatus}</span>
            </span>
          </div>

          {/* Middle Column 1: Platform */}
          <div className="lg:col-span-2">
            <p className="text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]">
              {f.platformHeading}
            </p>
            <ul className="mt-3 space-y-2.5">
              {platformLinks.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="text-[13px] text-[#64748B] transition-colors hover:text-[#18181B] dark:text-[#8A8A93] dark:hover:text-[#F4F4F5]"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Middle Column 2: Evaluation */}
          <div className="lg:col-span-3">
            <p className="text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]">
              {f.evaluationHeading}
            </p>
            <ul className="mt-3 space-y-2.5">
              {evaluationLinks.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="text-[13px] text-[#64748B] transition-colors hover:text-[#18181B] dark:text-[#8A8A93] dark:hover:text-[#F4F4F5]"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Right Column: Controls & Source */}
          <div className="lg:col-span-3">
            <p className="text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]">
              {f.controlsHeading}
            </p>

            <div className="mt-3 flex flex-col items-start gap-2.5 text-[13px]">
              <button
                type="button"
                onClick={toggleLang}
                className="inline-flex items-center gap-2 rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#EFEFF1] dark:border-[#222226] dark:bg-[#141417] dark:text-[#F4F4F5] dark:hover:bg-[#1A1A1F]"
              >
                <Globe className="h-3.5 w-3.5 text-[#64748B] dark:text-[#8A8A93]" strokeWidth={1.5} aria-hidden="true" />
                <span>
                  {f.langLabel}: {lang === 'en' ? 'EN / हिं' : 'हिं / EN'}
                </span>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-2 text-xs text-[#64748B] transition-colors hover:text-[#18181B] dark:text-[#8A8A93] dark:hover:text-[#F4F4F5]"
              >
                {isDark ? (
                  <Moon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Sun className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                )}
                <span>{isDark ? f.themeDark : f.themeLight}</span>
              </button>

              <a
                href="https://github.com/VinitRao882/BeyondCampus"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#18181B] transition-colors hover:text-[#059669] dark:text-[#F4F4F5] dark:hover:text-[#10B981]"
              >
                <span>{f.github}</span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Micro-Bar */}
      <div className="border-t border-[#E4E4E7] dark:border-[#222226]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-[11px] text-[#64748B] sm:px-6 dark:text-[#8A8A93]">
          <span className="tabular-nums">{f.microBar}</span>
          <span className="font-mono-tabular">github.com/VinitRao882/BeyondCampus</span>
        </div>
      </div>
    </footer>
  );
}
