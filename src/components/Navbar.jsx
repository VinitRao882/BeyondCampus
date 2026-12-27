import { Link, useLocation } from 'react-router-dom';
import { Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from './ThemeToggle';
import { BrandMark } from './BrandLogo';
import { ROUTE_TITLES } from './Sidebar';

/**
 * Liquid Glass minimal top bar with capsule controls & split language pill.
 */
export default function Navbar({
  sidebarOpen,
  sidebarCollapsed,
  onToggleSidebar,
  isOnline,
}) {
  const { lang, setLang, t } = useI18n();
  const { session } = useAuth();
  const { pathname } = useLocation();
  const pageTitle = ROUTE_TITLES[pathname] || 'Overview';
  const toggleLabel = sidebarCollapsed
    ? 'Expand sidebar (Ctrl+B)'
    : 'Collapse sidebar (Ctrl+B)';

  return (
    <header className="lg-chrome sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b px-4 sm:px-6">
      {/* Left: Circular Liquid Glass sidebar toggle + title */}
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-controls="bc-sidebar"
          aria-expanded={!sidebarCollapsed}
          aria-label={toggleLabel}
          title={toggleLabel}
          className="lg-pill hidden h-8 w-8 items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 lg:inline-flex"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <PanelLeftClose className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleSidebar}
          aria-controls="bc-sidebar-mobile"
          aria-expanded={Boolean(sidebarOpen)}
          aria-label="Toggle navigation menu"
          className="lg-pill inline-flex h-8 w-8 items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 lg:hidden"
        >
          <Menu className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
        </button>

        <BrandMark className={`h-5 w-auto ${sidebarCollapsed ? '' : 'lg:hidden'}`} />

        <span className="font-display truncate text-[14px] font-semibold tracking-[-0.015em] text-[#09090B] dark:text-[#FAFAFA]">
          {pageTitle}
        </span>
      </div>

      {/* Right: Glass sync pill, split EN|हिं capsule, ThemeToggle, Sign up */}
      <div className="flex items-center gap-2">
        <span
          title={isOnline ? t.status.online : t.status.offline}
          aria-live="polite"
          className={`hidden h-8 items-center gap-2 px-3 text-xs font-medium whitespace-nowrap sm:inline-flex ${
            isOnline ? 'lg-pill' : 'lg-pill-amber'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isOnline
                ? 'bg-[#059669] dark:bg-[#34D399]'
                : 'bg-[#D97706] dark:bg-[#FBBF24]'
            }`}
            aria-hidden="true"
          />
          <span>{isOnline ? t.status.online : t.status.savedLocal}</span>
        </span>

        <div
          role="group"
          aria-label="Language"
          className="lg-group inline-flex h-8 items-center p-0.5"
        >
          <button
            type="button"
            onClick={() => setLang('en')}
            aria-pressed={lang === 'en'}
            className={`inline-flex h-full items-center rounded-full px-2.5 text-[11px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 ${
              lang === 'en'
                ? 'bg-[#18181B] text-white shadow-xs dark:bg-white/22 dark:text-[#FAFAFA]'
                : 'text-[#52525B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
            }`}
          >
            EN
          </button>
          <span className="lg-divider" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setLang('hi')}
            aria-pressed={lang === 'hi'}
            className={`inline-flex h-full items-center rounded-full px-2.5 text-[11px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 ${
              lang === 'hi'
                ? 'bg-[#18181B] text-white shadow-xs dark:bg-white/22 dark:text-[#FAFAFA]'
                : 'text-[#52525B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
            }`}
          >
            हिं
          </button>
        </div>

        <ThemeToggle />

        {!session && (
          <Link
            to="/signup"
            className="lg-pill-primary hidden h-8 items-center px-3.5 text-xs font-semibold whitespace-nowrap sm:inline-flex"
          >
            Sign up
          </Link>
        )}
      </div>
    </header>
  );
}
