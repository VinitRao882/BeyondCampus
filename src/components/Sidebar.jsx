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
      { to: '/candidate/proof-card', label: 'Proof Card', Icon: ShieldCheck, dot: 'bg-[#059669] dark:bg-[#10B981]' },
    ],
  },
  {
    id: 'evaluation',
    label: 'Evaluation',
    items: [
      { to: '/reviewer/console', label: 'Reviewer Console', Icon: ClipboardCheck, dot: 'bg-[#0284C7] dark:bg-[#38BDF8]' },
      { to: '/recruiter/dashboard', label: 'Blind Shortlist', Icon: Users, meta: '03' },
      { to: '/recruiter/comparison', label: '3-Candidate Demo', Icon: GitCompare },
      { to: '/recruiter/reveal', label: 'Reveal Gate', Icon: Lock, dot: 'bg-[#D97706] dark:bg-[#F59E0B]' },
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

  // Close mobile drawer when route changes
  useEffect(() => {
    onClose?.();
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return NAV_GROUPS;
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        item.label.toLowerCase().includes(q)
      ),
    })).filter((group) => group.items.length > 0);
  }, [query]);

  const linkClass = ({ isActive }) =>
    `group flex h-8 items-center justify-between gap-2 rounded-lg px-2.5 text-[13px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 dark:focus-visible:ring-[#10B981]/40 ${
      isActive
        ? 'bg-white font-medium text-[#18181B] shadow-[0_1px_2px_rgba(0,0,0,0.04)] ring-1 ring-[#E4E4E7] dark:bg-[#1A1A1F] dark:text-[#F4F4F5] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] dark:ring-[#26262C]'
        : 'font-normal text-[#64748B] hover:bg-black/[0.03] hover:text-[#18181B] dark:text-[#8A8A93] dark:hover:bg-white/[0.03] dark:hover:text-[#F4F4F5]'
    }`;

  const sidebarBody = (
    <div className="flex h-full flex-col bg-[#EFEFF1] dark:bg-[#111113]">
      {/* Brand Row */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#E4E4E7] px-4 dark:border-[#222226]">
        <Link
          to="/"
          aria-label="BeyondCampus Home"
          className="inline-flex items-center rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 dark:focus-visible:ring-[#10B981]/40"
        >
          <BrandLogo size="sm" showDivider />
        </Link>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close sidebar"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#64748B] hover:bg-black/5 hover:text-[#18181B] lg:hidden dark:text-[#8A8A93] dark:hover:bg-white/5 dark:hover:text-[#F4F4F5]"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>

      {/* Search / Filter Bar */}
      <div className="px-3 pt-4">
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#64748B] dark:text-[#8A8A93]"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            aria-label="Filter navigation"
            className="h-8 w-full rounded-lg border border-[#E4E4E7] bg-white pl-8 pr-11 text-[13px] text-[#18181B] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#059669]/30 dark:border-[#222226] dark:bg-[#141417] dark:text-[#F4F4F5] dark:placeholder:text-[#8A8A93] dark:focus:ring-[#10B981]/30"
          />
          <kbd className="font-mono-tabular pointer-events-none absolute right-2 hidden rounded border border-[#E4E4E7] bg-[#F6F6F7] px-1 py-0.5 text-[10px] text-[#64748B] sm:inline-block dark:border-[#2A2A30] dark:bg-[#1A1A1F] dark:text-[#8A8A93]">
            ⌘K
          </kbd>
        </div>
      </div>

      {/* Grouped Navigation */}
      <nav
        aria-label="Sidebar navigation"
        className="flex-1 overflow-y-auto px-3 pb-4 pt-6"
      >
        {filteredGroups.length === 0 ? (
          <p className="px-2.5 text-xs text-[#64748B] dark:text-[#8A8A93]">
            No views match &ldquo;{query}&rdquo;
          </p>
        ) : (
          <div className="space-y-6">
            {filteredGroups.map((group) => (
              <div key={group.id}>
                <p className="mb-2 px-2.5 text-xs font-medium text-[#64748B] dark:text-[#8A8A93]">
                  {group.label}
                </p>
                <div className="flex flex-col gap-0.5">
                  {group.items.map(({ to, label, Icon, end, dot, meta }) => (
                    <NavLink
                      key={to}
                      to={to}
                      end={end}
                      className={linkClass}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className="h-4 w-4 shrink-0"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        <span className="truncate">{label}</span>
                      </span>
                      {meta ? (
                        <span className="font-mono-tabular text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                          {meta}
                        </span>
                      ) : dot ? (
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`}
                          aria-hidden="true"
                        />
                      ) : null}
                    </NavLink>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </nav>

      {/* Compact Status + Account Footer */}
      <div className="shrink-0 space-y-2 border-t border-[#E4E4E7] p-3 dark:border-[#222226]">
        {session ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 dark:border-[#222226] dark:bg-[#141417]">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#059669] dark:bg-[#10B981]"
                  aria-hidden="true"
                />
                <span className="truncate text-xs font-medium capitalize text-[#18181B] dark:text-[#F4F4F5]">
                  {session.role}
                </span>
              </div>
              <p className="font-mono-tabular mt-0.5 truncate text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                {session.id}
              </p>
            </div>
            <button
              type="button"
              onClick={signOut}
              title="Sign out"
              aria-label="Sign out"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E4E4E7] text-[#64748B] transition-colors hover:bg-[#EFEFF1] hover:text-[#18181B] dark:border-[#26262C] dark:text-[#8A8A93] dark:hover:bg-[#1A1A1F] dark:hover:text-[#F4F4F5]"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <Link
            to="/signup"
            className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#059669] px-3 text-xs font-medium text-white transition-colors hover:bg-[#047857] dark:bg-[#10B981] dark:text-[#0A0A0B] dark:hover:bg-[#34D399]"
          >
            <UserPlus className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            <span>Sign up / Sign in</span>
          </Link>
        )}

        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E4E4E7] bg-white px-3 py-1.5 dark:border-[#222226] dark:bg-[#141417]">
          <div className="flex min-w-0 items-center gap-1.5">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                isOnline
                  ? 'bg-[#059669] dark:bg-[#10B981]'
                  : 'bg-[#D97706] dark:bg-[#F59E0B]'
              }`}
              aria-hidden="true"
            />
            <span className="truncate text-[11px] font-medium text-[#64748B] dark:text-[#8A8A93]">
              IndexedDB {isOnline ? t.status.online : t.status.savedLocal}
            </span>
          </div>
          <span className="font-mono-tabular shrink-0 text-[10px] text-[#64748B] dark:text-[#8A8A93]">
            {session?.id || 'BC-101'}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent collapsible sidebar */}
      <aside
        id="bc-sidebar"
        aria-hidden={collapsed}
        style={{ visibility: collapsed ? 'hidden' : 'visible' }}
        className={`sticky top-0 hidden h-screen shrink-0 overflow-hidden transition-[width,visibility] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] lg:block ${
          collapsed
            ? 'w-0 border-r-0'
            : 'w-60 border-r border-[#E4E4E7] dark:border-[#222226]'
        }`}
      >
        <div className="h-full w-60">{sidebarBody}</div>
      </aside>

      {/* Mobile collapsible drawer */}
      {open && (
        <div
          id="bc-sidebar-mobile"
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={onClose}
            className="fixed inset-0 bg-black/50"
          />
          <aside className="relative z-10 h-full w-64 max-w-[82vw] border-r border-[#E4E4E7] dark:border-[#222226]">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
}
