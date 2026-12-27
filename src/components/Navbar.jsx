import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import ThemeToggle from './ThemeToggle';

export default function Navbar() {
  const { lang, setLang, t } = useI18n();
  const { pathname } = useLocation();
  const isCandidateRoute = pathname.startsWith('/candidate');

  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const links = [
    { to: '/', label: t.nav.home, end: true },
    { to: '/candidate/task', label: t.nav.candidate },
    { to: '/reviewer/console', label: t.nav.reviewer },
    { to: '/recruiter/dashboard', label: t.nav.recruiter },
    { to: '/recruiter/comparison', label: t.nav.comparison },
  ];

  const desktopLinkClass = ({ isActive }) =>
    `inline-flex h-8 items-center rounded-lg px-3 text-[13px] font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B]/35 dark:focus-visible:ring-emerald-400/40 ${
      isActive
        ? 'bg-[#064E3B]/[0.08] text-[#064E3B] dark:bg-emerald-500/15 dark:text-emerald-300'
        : 'text-slate-600 hover:bg-slate-900/[0.04] hover:text-slate-900 dark:text-[#A3B1C2] dark:hover:bg-white/[0.05] dark:hover:text-[#EEF2F6]'
    }`;

  const mobileLinkClass = ({ isActive }) =>
    `inline-flex h-10 items-center rounded-lg px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B]/35 dark:focus-visible:ring-emerald-400/40 ${
      isActive
        ? 'bg-[#064E3B]/[0.08] text-[#064E3B] dark:bg-emerald-500/15 dark:text-emerald-300'
        : 'text-slate-600 hover:bg-slate-900/[0.04] hover:text-slate-900 dark:text-[#A3B1C2] dark:hover:bg-white/[0.05] dark:hover:text-[#EEF2F6]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-900/[0.08] bg-[#F8FAF9]/90 backdrop-blur-md transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#0B111A]/90">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Wordmark + optional Candidate anonymous badge */}
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg py-1 text-slate-900 transition-opacity duration-150 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B]/35 dark:text-[#EEF2F6] dark:focus-visible:ring-emerald-400/40"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect
                x="1.5"
                y="1.5"
                width="17"
                height="17"
                rx="5"
                className="stroke-[#064E3B] dark:stroke-[#10B981]"
                strokeWidth="1.6"
              />
              <path
                d="M6 10.2L8.7 12.9L14 7.3"
                className="stroke-[#064E3B] dark:stroke-[#34D399]"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="text-[16px] font-semibold leading-none tracking-[-0.02em]">
              {t.brand}
            </span>
          </Link>

          {isCandidateRoute && (
            <span className="font-mono-tabular hidden h-6 items-center rounded-md border border-slate-900/10 bg-white px-2 text-[11px] font-medium text-slate-700 sm:inline-flex dark:border-white/10 dark:bg-[#192334] dark:text-[#A3B1C2]">
              BC-101
            </span>
          )}
        </div>

        {/* Center: Clean primary nav */}
        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {links.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={desktopLinkClass}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Right: Sync status, EN/HI toggle, ThemeToggle, mobile trigger */}
        <div className="flex items-center gap-2">
          <span
            title={isOnline ? t.status.online : t.status.offline}
            aria-live="polite"
            className={`hidden h-8 items-center gap-2 rounded-full border px-3 text-xs font-medium whitespace-nowrap lg:inline-flex ${
              isOnline
                ? 'border-slate-900/[0.08] bg-white text-slate-600 dark:border-white/[0.1] dark:bg-[#111926] dark:text-[#A3B1C2]'
                : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isOnline
                  ? 'bg-[#059669] dark:bg-[#34D399]'
                  : 'bg-amber-600 dark:bg-amber-400'
              }`}
              aria-hidden="true"
            />
            <span>{isOnline ? t.status.online : t.status.savedLocal}</span>
          </span>

          <div
            role="group"
            aria-label="Language"
            className="inline-flex h-8 items-center rounded-lg border border-slate-900/[0.08] bg-white p-0.5 dark:border-white/[0.1] dark:bg-[#111926]"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={`inline-flex h-full items-center rounded-md px-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B]/35 dark:focus-visible:ring-emerald-400/40 ${
                lang === 'en'
                  ? 'bg-[#064E3B] text-white dark:bg-[#10B981] dark:text-[#042F2E]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#A3B1C2] dark:hover:text-[#EEF2F6]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('hi')}
              aria-pressed={lang === 'hi'}
              className={`inline-flex h-full items-center rounded-md px-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B]/35 dark:focus-visible:ring-emerald-400/40 ${
                lang === 'hi'
                  ? 'bg-[#064E3B] text-white dark:bg-[#10B981] dark:text-[#042F2E]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#A3B1C2] dark:hover:text-[#EEF2F6]'
              }`}
            >
              हिं
            </button>
          </div>

          <ThemeToggle />

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-900/[0.08] bg-white text-slate-700 transition-colors duration-150 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B]/35 md:hidden dark:border-white/[0.1] dark:bg-[#111926] dark:text-[#A3B1C2] dark:hover:bg-[#192334] dark:focus-visible:ring-emerald-400/40"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Menu className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile"
          className="border-t border-slate-900/[0.08] bg-white px-4 py-3 md:hidden dark:border-white/[0.08] dark:bg-[#111926]"
        >
          <div className="flex flex-col gap-1">
            {links.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={mobileLinkClass}
              >
                {item.label}
              </NavLink>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-900/[0.08] pt-3 text-xs font-medium text-slate-600 dark:border-white/[0.08] dark:text-[#A3B1C2]">
            <span className="inline-flex items-center gap-2">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isOnline
                    ? 'bg-[#059669] dark:bg-[#34D399]'
                    : 'bg-amber-600 dark:bg-amber-400'
                }`}
                aria-hidden="true"
              />
              <span>{isOnline ? t.status.online : t.status.offline}</span>
            </span>
            {isCandidateRoute && (
              <span className="font-mono-tabular rounded border border-slate-900/10 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700 dark:border-white/10 dark:bg-[#192334] dark:text-[#EEF2F6]">
                BC-101
              </span>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
