import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X, LogIn, LogOut, UserCheck } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import { useAuth } from '../hooks/useAuth';

export default function Navbar() {
  const { lang, setLang, t } = useI18n();
  const { isAuthenticated, role, signOut } = useAuth();
  const { pathname } = useLocation();
  const isHome = pathname === '/';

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
    `inline-flex h-8 items-center rounded-full px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]/35 ${
      isActive
        ? 'bg-[#064e3b]/[0.08] text-[#064e3b]'
        : 'text-slate-600 hover:bg-slate-900/[0.04] hover:text-slate-900'
    }`;

  const mobileLinkClass = ({ isActive }) =>
    `inline-flex h-10 items-center rounded-lg px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]/35 ${
      isActive
        ? 'bg-[#064e3b]/[0.08] text-[#064e3b]'
        : 'text-slate-600 hover:bg-slate-900/[0.04] hover:text-slate-900'
    }`;

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-150 ${
        isHome
          ? 'border-b border-transparent bg-[#f8faf9]/90 backdrop-blur-sm'
          : 'border-b border-slate-900/[0.08] bg-white/95 backdrop-blur-sm'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Left: Wordmark */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg py-1 text-[#052e16] transition-opacity duration-150 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]/35"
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
              rx="4.5"
              stroke="#064e3b"
              strokeWidth="1.5"
            />
            <path
              d="M5.5 9.25L7.9 11.65L12.5 6.75"
              stroke="#064e3b"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-[16px] font-semibold leading-none tracking-[-0.02em]">
            {t.brand}
          </span>
        </Link>

        {/* Sub-page quick nav (hidden on Home so the hero top bar stays ultra-minimal) */}
        {!isHome && (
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
        )}

        {/* Right: Sync Pill + Compact EN/HI Toggle + Auth + Outlined Pill CTA */}
        <div className="flex items-center gap-2">
          <span
            title={isOnline ? t.status.online : t.status.offline}
            aria-live="polite"
            className={`hidden h-8 items-center gap-2 rounded-full border px-3 text-xs font-medium sm:inline-flex ${
              isOnline
                ? 'border-emerald-950/10 bg-white text-slate-600'
                : 'border-amber-600/30 bg-amber-50 text-amber-900'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isOnline ? 'bg-[#059669]' : 'bg-amber-600'
              }`}
              aria-hidden="true"
            />
            <span>{isOnline ? t.status.online : t.status.savedLocal}</span>
          </span>

          <div
            role="group"
            aria-label="Language"
            className="inline-flex h-8 items-center rounded-full border border-emerald-950/10 bg-white p-0.5"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={`inline-flex h-full items-center rounded-full px-2.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]/35 ${
                lang === 'en'
                  ? 'bg-[#064e3b] text-white'
                  : 'text-slate-600 hover:text-[#052e16]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('hi')}
              aria-pressed={lang === 'hi'}
              className={`inline-flex h-full items-center rounded-full px-2.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]/35 ${
                lang === 'hi'
                  ? 'bg-[#064e3b] text-white'
                  : 'text-slate-600 hover:text-[#052e16]'
              }`}
            >
              हिं
            </button>
          </div>

          {isAuthenticated ? (
            <div className="hidden items-center gap-1.5 sm:flex">
              <span className="inline-flex h-8 items-center gap-1 rounded-full border border-emerald-950/10 bg-white px-3 text-xs font-medium capitalize text-[#064e3b]">
                <UserCheck className="h-3.5 w-3.5 text-[#059669]" />
                <span>{role}</span>
              </span>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex h-8 items-center gap-1 rounded-full border border-emerald-950/10 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{t.auth.signOutBtn}</span>
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="hidden h-8 items-center gap-1 rounded-full border border-[#064e3b]/25 bg-white px-3.5 text-xs font-medium text-[#064e3b] whitespace-nowrap transition-colors duration-150 hover:border-[#064e3b]/50 hover:bg-emerald-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]/35 sm:inline-flex"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>{t.auth.signInNav}</span>
            </Link>
          )}

          <Link
            to="/recruiter/comparison"
            className="hidden h-8 items-center rounded-full border border-[#064e3b]/25 bg-white px-4 text-xs font-medium text-[#064e3b] whitespace-nowrap transition-colors duration-150 hover:border-[#064e3b]/50 hover:bg-emerald-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]/35 lg:inline-flex"
          >
            {t.nav.ctaPill}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-emerald-950/10 bg-white text-slate-700 transition-colors duration-150 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]/35 md:hidden"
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
          className="border-t border-slate-900/[0.08] bg-white px-4 py-3 md:hidden"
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
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-900/[0.08] pt-3 text-xs font-medium text-slate-600">
            <div className="flex items-center gap-2">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isOnline ? 'bg-[#059669]' : 'bg-amber-600'
                }`}
                aria-hidden="true"
              />
              <span>{isOnline ? t.status.online : t.status.offline}</span>
            </div>
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  signOut();
                }}
                className="font-semibold text-[#064e3b]"
              >
                {t.auth.signOutBtn} ({role})
              </button>
            ) : (
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="font-semibold text-[#064e3b]"
              >
                {t.auth.signInNav}
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
