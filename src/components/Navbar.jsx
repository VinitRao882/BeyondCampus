import { Link, useLocation } from 'react-router-dom';
import { Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import { useAuth } from '../context/AuthContext';
import LangToggle from './LangToggle';
import ThemeToggle from './ThemeToggle';
import ProfileMenu from './ProfileMenu';
import { BrandMark } from './BrandLogo';
import { ROUTE_TITLES } from './Sidebar';

export default function Navbar({ sidebarOpen, sidebarCollapsed, onToggleSidebar }) {
  const { t } = useI18n();
  const { session } = useAuth();
  const { pathname } = useLocation();
  const pageTitle = t.shell.routes[pathname] || ROUTE_TITLES[pathname] || t.shell.routes['/'];
  const toggleLabel = sidebarCollapsed ? t.shell.expandSidebar : t.shell.collapseSidebar;

  return (
    <header className="lg-chrome sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-controls="bc-sidebar"
          aria-expanded={!sidebarCollapsed}
          aria-label={toggleLabel}
          title={toggleLabel}
          className="lg-pill hidden h-8 w-8 items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#575757] lg:inline-flex"
        >
          {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" /> : <PanelLeftClose className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />}
        </button>

        <button
          type="button"
          onClick={onToggleSidebar}
          aria-controls="bc-sidebar-mobile"
          aria-expanded={Boolean(sidebarOpen)}
          aria-label={t.shell.toggleMenu}
          className="lg-pill inline-flex h-8 w-8 items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#575757] lg:hidden"
        >
          <Menu className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
        </button>

        <BrandMark className={`h-5 w-auto ${sidebarCollapsed ? '' : 'lg:hidden'}`} />
        <span className="font-display truncate text-[14px] font-semibold tracking-[-0.015em] text-[#252422] dark:text-[#fffcf2]">
          {pageTitle}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <LangToggle />

        <ThemeToggle />

        {session ? (
          <ProfileMenu />
        ) : (
          <Link to="/signup" className="lg-pill-primary hidden h-8 items-center px-3.5 text-xs font-semibold whitespace-nowrap sm:inline-flex">
            {t.shell.signUp}
          </Link>
        )}
      </div>
    </header>
  );
}
