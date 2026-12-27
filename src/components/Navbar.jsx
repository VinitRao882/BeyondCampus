import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ShieldCheck, Wifi, WifiOff, Languages, Menu, X } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';

export default function Navbar() {
  const { lang, toggleLang, t } = useI18n();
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
    { to: '/candidate/task', label: t.nav.candidate },
    { to: '/reviewer/console', label: t.nav.reviewer },
    { to: '/recruiter/dashboard', label: t.nav.recruiter },
    { to: '/recruiter/comparison', label: t.nav.comparison },
  ];

  const linkClass = ({ isActive }) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
      isActive
        ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Brand Logo */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex shrink-0 items-center gap-2.5 text-slate-900"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#065f46] text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <span className="block text-base font-bold tracking-tight">
              {t.brand}
            </span>
            <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
              {t.tagline}
            </span>
          </div>
        </Link>

        {/* Desktop Role Switcher */}
        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {links.map((item) => (
            <NavLink key={item.to} to={item.to} className={linkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Controls: Offline Indicator + EN/HI Toggle + Mobile Menu */}
        <div className="flex items-center gap-2">
          <span
            title={isOnline ? t.status.online : t.status.offline}
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium sm:inline-flex ${
              isOnline
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-300 bg-amber-50 text-amber-900'
            }`}
          >
            {isOnline ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" />
            )}
            <span>{isOnline ? t.status.online : t.status.savedLocal}</span>
          </span>

          <button
            type="button"
            onClick={toggleLang}
            aria-label="Toggle language between English and Hindi"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 shadow-xs transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900"
          >
            <Languages className="h-3.5 w-3.5 text-[#059669]" />
            <span>{lang === 'en' ? 'EN / हिं' : 'हिं / EN'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile"
          className="border-t border-slate-200 bg-white px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {links.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={linkClass}
              >
                {item.label}
              </NavLink>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-2.5 text-xs font-medium text-slate-600">
            {isOnline ? (
              <Wifi className="h-3.5 w-3.5 text-emerald-700" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-amber-700" />
            )}
            <span>{isOnline ? t.status.online : t.status.offline}</span>
          </div>
        </nav>
      )}
    </header>
  );
}
