import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Home,
  FileCode2,
  Terminal,
  Mic,
  ShieldCheck,
  ClipboardCheck,
  Users,
  GitCompare,
  Lock,
  Search,
  X,
  UserPlus,
  LogOut,
} from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import { useAuth } from '../context/AuthContext';
import BrandLogo from './BrandLogo';

const NAV_GROUPS = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      { to: '/', label: 'Home', Icon: Home, end: true },
      { to: '/candidate/task', label: 'Task Brief', Icon: FileCode2 },
      { to: '/candidate/workspace', label: 'Task Workspace', Icon: Terminal },
      { to: '/candidate/viva', label: 'Live Viva', Icon: Mic },
      { to: '/candidate/proof-card', label: 'Proof Card', Icon: ShieldCheck, dot: 'bg-[#000000] dark:bg-[#e4e4e4]' },
    ],
  },
  {
    id: 'evaluation',
    label: 'Evaluation',
    items: [
      { to: '/reviewer/console', label: 'Reviewer Console', Icon: ClipboardCheck, dot: 'bg-[#575757] dark:bg-[#a7a7a7]' },
      { to: '/recruiter/dashboard', label: 'Blind Shortlist', Icon: Users, meta: '03' },
      { to: '/recruiter/comparison', label: '3-Candidate Demo', Icon: GitCompare },
      { to: '/recruiter/reveal', label: 'Reveal Gate', Icon: Lock, dot: 'bg-[#7a7a7a] dark:bg-[#696969]' },
    ],
  },
];

export const ROUTE_TITLES = {
  '/': 'Overview',
  '/candidate/task': 'Task Brief',
  '/candidate/workspace': 'Task Workspace',
  '/candidate/viva': 'Live Viva',
  '/candidate/proof-card': 'Proof Card',
  '/reviewer/console': 'Reviewer Console',
  '/recruiter/dashboard': 'Blind Shortlist',
  '/recruiter/comparison': '3-Candidate Demo',
  '/recruiter/reveal': 'Reveal Gate',
};

export default function Sidebar({ open, collapsed = false, onClose, isOnline }) {
  const { t } = useI18n();
  const { session, signOut } = useAuth();
  const { pathname } = useLocation();
  const [query, setQuery] = useState('');
  const searchRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    onClose?.();
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return NAV_GROUPS;
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => item.label.toLowerCase().includes(q)),
    })).filter((group) => group.items.length > 0);
  }, [query]);

  const linkClass = ({ isActive }) =>
    `group flex h-8 items-center justify-between gap-2 rounded-full px-3 text-[13px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#575757] ${
      isActive
        ? 'bg-[#000000] font-medium text-[#e4e4e4] dark:bg-[#232323] dark:text-[#e4e4e4] dark:ring-1 dark:ring-[#343434]'
        : 'font-normal text-[#464646] hover:bg-[#c3c3c3]/50 hover:text-[#000000] dark:text-[#8f8f8f] dark:hover:bg-[#151515] dark:hover:text-[#e4e4e4]'
    }`;

  const sidebarBody = (
    <div className="lg-chrome flex h-full flex-col border-r-0">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#bcbcbc] px-4 dark:border-[#232323]">
        <Link to="/" aria-label="BeyondCampus Home" className="inline-flex items-center rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#575757]">
          <BrandLogo size="sm" showDivider />
        </Link>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sidebar"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#575757] hover:bg-[#c3c3c3]/60 hover:text-[#000000] lg:hidden dark:text-[#7a7a7a] dark:hover:bg-[#232323] dark:hover:text-[#e4e4e4]"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>

      <div className="px-3 pt-4">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#575757] dark:text-[#7a7a7a]" strokeWidth={1.5} aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            aria-label="Filter navigation"
            className="lg-input h-8 w-full rounded-full pl-8 pr-11 text-[13px] text-[#000000] placeholder:text-[#696969] focus:outline-none focus:ring-2 focus:ring-[#575757] dark:text-[#e4e4e4] dark:placeholder:text-[#696969]"
          />
          <kbd className="font-mono-tabular pointer-events-none absolute right-2 hidden rounded border border-[#a5a5a5] bg-[#e1e1e1] px-1 py-0.5 text-[10px] text-[#464646] sm:inline-block dark:border-[#343434] dark:bg-[#111111] dark:text-[#7a7a7a]">
            ⌘K
          </kbd>
        </div>
      </div>

      <nav aria-label="Sidebar navigation" className="flex-1 overflow-y-auto px-3 pb-4 pt-6">
        {filteredGroups.length === 0 ? (
          <p className="px-2.5 text-xs text-[#575757] dark:text-[#7a7a7a]">No views match &ldquo;{query}&rdquo;</p>
        ) : (
          <div className="space-y-6">
            {filteredGroups.map((group) => (
              <div key={group.id}>
                <p className="mb-2 px-2.5 text-xs font-medium text-[#575757] dark:text-[#7a7a7a]">{group.label}</p>
                <div className="flex flex-col gap-0.5">
                  {group.items.map(({ to, label, Icon, end, dot, meta }) => (
                    <NavLink key={to} to={to} end={end} className={linkClass}>
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                        <span className="truncate">{label}</span>
                      </span>
                      {meta ? (
                        <span className="font-mono-tabular text-[11px] opacity-75">{meta}</span>
                      ) : dot ? (
                        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
                      ) : null}
                    </NavLink>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </nav>

      <div className="shrink-0 space-y-2 border-t border-[#bcbcbc] p-3 dark:border-[#232323]">
        {session ? (
          <div className="lg-card flex items-center justify-between gap-2 rounded-xl px-3 py-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#000000] dark:bg-[#e4e4e4]" aria-hidden="true" />
                <span className="truncate text-xs font-medium capitalize text-[#000000] dark:text-[#e4e4e4]">{session.role}</span>
              </div>
              <p className="font-mono-tabular mt-0.5 truncate text-[11px] text-[#575757] dark:text-[#7a7a7a]">{session.id}</p>
            </div>
            <button type="button" onClick={signOut} title="Sign out" aria-label="Sign out" className="lg-pill inline-flex h-7 w-7 shrink-0 items-center justify-center">
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <Link to="/signup" className="lg-pill-primary flex h-9 w-full items-center justify-center gap-1.5 px-3 text-xs font-semibold">
            <UserPlus className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
            <span>Sign up / Sign in</span>
          </Link>
        )}

        <div className="lg-well flex items-center justify-between gap-2 rounded-full px-3 py-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${isOnline ? 'bg-[#000000] dark:bg-[#e4e4e4]' : 'bg-[#696969] dark:bg-[#8f8f8f]'}`} aria-hidden="true" />
            <span className="truncate text-[11px] font-medium text-[#464646] dark:text-[#8f8f8f]">
              IndexedDB {isOnline ? t.status.online : t.status.savedLocal}
            </span>
          </div>
          <span className="font-mono-tabular shrink-0 text-[10px] text-[#575757] dark:text-[#7a7a7a]">{session?.id || 'BC-101'}</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside
        id="bc-sidebar"
        aria-hidden={collapsed}
        style={{ visibility: collapsed ? 'hidden' : 'visible' }}
        className={`sticky top-0 hidden h-screen shrink-0 overflow-hidden transition-[width,visibility] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] lg:block ${
          collapsed ? 'w-0 border-r-0' : 'w-60 border-r border-[#bcbcbc] dark:border-[#232323]'
        }`}
      >
        <div className="h-full w-60">{sidebarBody}</div>
      </aside>

      {open && (
        <div id="bc-sidebar-mobile" className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <button type="button" aria-label="Close navigation menu" onClick={onClose} className="fixed inset-0 bg-black/70" />
          <aside className="relative z-10 h-full w-64 max-w-[82vw] border-r border-[#bcbcbc] dark:border-[#232323]">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
}
