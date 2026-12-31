import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Home,
  GraduationCap,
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
import { TEACHBACK_ENABLED } from '../services/api';
import { useBeyondCampus } from '../hooks/useBeyondCampusState';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import BrandLogo from './BrandLogo';
import ProfileAvatar from './ProfileAvatar';
import { candidateStageBlock } from '../services/workflowRules';
import { BRAND } from '../config/brand';

const NAV_GROUPS = [
  {
    id: 'overview',
    labelKey: 'overviewGroup',
    roles: ['candidate'],
    items: [
      { to: '/', labelKey: 'home', Icon: Home, end: true },
      { to: '/verify', labelKey: 'verify', Icon: ShieldCheck },
      { to: '/candidate/dashboard', labelKey: 'candidateDashboard', roles: ['candidate'], Icon: Users },
      { to: '/candidate/task', labelKey: 'task', Icon: FileCode2 },
      { to: '/candidate/workspace', labelKey: 'workspace', Icon: Terminal },
      { to: '/candidate/viva', labelKey: 'viva', Icon: Mic },
      { to: '/candidate/proof-card', labelKey: 'proof', Icon: ShieldCheck, dot: 'bg-[#eb5e28]' },
      ...(TEACHBACK_ENABLED ? [{ to: '/candidate/teachback', labelKey: 'teachback', Icon: GraduationCap }] : []),
    ],
  },
  {
    id: 'evaluation',
    labelKey: 'evaluationGroup',
    roles: ['reviewer', 'admin', 'recruiter'],
    items: [
      { to: '/reviewer/console', labelKey: 'reviewer', roles: ['reviewer','admin'], Icon: ClipboardCheck, dot: 'bg-[#6a655e] dark:bg-[#ccc5b9]' },
      { to: '/recruiter/dashboard', labelKey: 'dashboard', roles: ['recruiter'], Icon: Users },
      { to: '/recruiter/comparison', labelKey: 'comparison', roles: ['recruiter'], Icon: GitCompare },
      { to: '/recruiter/reveal', labelKey: 'reveal', roles: ['recruiter'], Icon: Lock, dot: 'bg-[#ab9f8b] dark:bg-[#807d76]' },
    ],
  },
];

export const ROUTE_TITLES = {
  '/': 'Overview',
  '/verify': 'Verify Skill Credential',
  '/profile': 'My Profile',
  '/candidate/dashboard': 'Candidate Dashboard',
  '/candidate/task': 'Task Brief',
  '/candidate/workspace': 'Task Workspace',
  '/candidate/viva': 'Live Viva',
  '/candidate/proof-card': 'Proof Card',
  '/candidate/teachback': 'TeachBack AI',
  '/reviewer/console': 'Admin / Reviewer Console',
  '/admin': 'Admin / Reviewer Console',
  '/recruiter/dashboard': 'Recruiter Blind Shortlist',
  '/recruiter/comparison': 'Cohort Benchmark',
  '/recruiter/reveal': 'Reveal Gate',
};

export default function Sidebar({ open, collapsed = false, onClose, isOnline }) {
  const { t, lang } = useI18n();
  const { session, profile, signOut } = useAuth();
  const { liveSession } = useBeyondCampus();
  const stageBlock = to => candidateStageBlock(liveSession, to, lang);
  const toast = useToast();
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
    const allowedGroups = NAV_GROUPS.map(group => ({
      ...group,
      items: group.items.filter(item => item.to === '/' || item.to === '/verify' || (group.roles.includes(session?.role) && (!item.roles || item.roles.includes(session.role)))),
    })).filter(group => group.items.length);
    const q = query.trim().toLowerCase();
    if (!q) return allowedGroups;
    return allowedGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => t.shell.navItems[item.labelKey].toLowerCase().includes(q)),
      }))
      .filter((group) => group.items.length > 0);
  }, [query, t, session]);

  const linkClass = ({ isActive }) =>
    `group flex h-8 items-center justify-between gap-2 rounded-full px-3 text-[13px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] ${
      isActive
        ? 'bg-[#fbdfd4] font-semibold text-[#97350e] ring-1 ring-[#f39f7e]/80 dark:bg-[#272523] dark:text-[#fffcf2] dark:ring-1 dark:ring-[#eb5e28]/70'
        : 'font-normal text-[#403d39] hover:bg-[#eae8e3] hover:text-[#252422] dark:text-[#aba8a4] dark:hover:bg-[#252422] dark:hover:text-[#fffcf2]'
    }`;

  const sidebarBody = (
    <div className="lg-chrome flex h-full flex-col border-r-0">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#e0dcd4] px-4 dark:border-[#34312e]">
        <Link to="/" aria-label={`${BRAND.name} Home`} className="inline-flex items-center rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28]">
          <BrandLogo size="sm" showDivider />
        </Link>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.shell.closeSidebar}
          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#6a655e] hover:bg-[#eae8e3] hover:text-[#252422] lg:hidden dark:text-[#928c84] dark:hover:bg-[#272523] dark:hover:text-[#fffcf2]"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>

      <div className="px-3 pt-4">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#6a655e] dark:text-[#928c84]" strokeWidth={1.5} aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.shell.searchPlaceholder}
            aria-label={t.shell.filterNavLabel}
            className="lg-input h-8 w-full rounded-full pl-8 pr-11 text-[13px] text-[#252422] placeholder:text-[#928c84] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/60 dark:text-[#fffcf2] dark:placeholder:text-[#807d76]"
          />
          <kbd className="font-mono-tabular pointer-events-none absolute right-2 hidden rounded border border-[#d6d0c6] bg-[#f5f3f1] px-1 py-0.5 text-[10px] text-[#6a655e] sm:inline-block dark:border-[#403d39] dark:bg-[#252422] dark:text-[#928c84]">
            ⌘K
          </kbd>
        </div>
      </div>

      <nav aria-label="Sidebar navigation" className="flex-1 overflow-y-auto px-3 pb-4 pt-6">
        {filteredGroups.length === 0 ? (
          <p className="px-2.5 text-xs text-[#6a655e] dark:text-[#928c84]">{t.shell.noViewsMatch} &ldquo;{query}&rdquo;</p>
        ) : (
          <div className="space-y-6">
            {filteredGroups.map((group) => (
              <div key={group.id}>
                <p className="mb-2 px-2.5 text-xs font-medium text-[#6a655e] dark:text-[#928c84]">{t.shell[group.labelKey]}</p>
                <div className="flex flex-col gap-0.5">
                  {group.items.map(({ to, labelKey, Icon, end, dot, meta }) => {
                    const reason = stageBlock(to);
                    if (reason) return <div key={to} aria-disabled="true" className="px-3 py-1.5 text-xs text-[#6a655e] dark:text-[#a7a7a7]">
                      <div className="flex items-center gap-2"><Icon className="h-4 w-4 shrink-0" aria-hidden="true"/><span>{t.shell.navItems[labelKey]}</span><Lock className="ml-auto h-3 w-3" aria-hidden="true"/></div>
                      <p className="pl-6 mt-0.5 text-[10px]">{reason}</p>
                    </div>;
                    return <NavLink key={to} to={to} end={end} className={linkClass}>
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                        <span className="truncate">{t.shell.navItems[labelKey]}</span>
                      </span>
                      {meta ? (
                        <span className="font-mono-tabular text-[11px] opacity-75">{meta}</span>
                      ) : dot ? (
                        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
                      ) : null}
                    </NavLink>;
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </nav>

      <div className="shrink-0 space-y-2 border-t border-[#e0dcd4] p-3 dark:border-[#34312e]">
        {session ? (
          <div className="lg-card flex items-center justify-between gap-2 rounded-xl p-2">
            <Link
              to="/profile"
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1 transition-colors hover:bg-[#eae8e3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] dark:hover:bg-[#2a2825]"
            >
              <ProfileAvatar
                src={profile?.avatarDataUrl}
                preset={profile?.avatarPreset}
                name={profile?.fullName || session.fullName || session.id}
                fallback={session.id}
                size="sm"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#252422] dark:text-[#fffcf2]">
                  {profile?.fullName || session.fullName || t.authPage.roles[session.role]?.label || session.role}
                </p>
                <p className="truncate text-[11px] text-[#6a655e] dark:text-[#928c84]">
                  {t.authPage.roles[session.role]?.label || session.role} · <span className="font-mono-tabular">{session.id}</span>
                </p>
              </div>
            </Link>
            <button
              type="button"
              onClick={async () => {
                await signOut();
                toast.info(t.toasts.signedOutTitle, t.toasts.signedOutMsg);
              }}
              title={t.shell.signOut}
              aria-label={t.shell.signOut}
              className="lg-pill inline-flex h-7 w-7 shrink-0 items-center justify-center"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <Link to="/signup" className="lg-pill-primary flex h-9 w-full items-center justify-center gap-1.5 px-3 text-xs font-semibold">
            <UserPlus className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
            <span>{t.shell.signUpOrIn}</span>
          </Link>
        )}

        <div className="lg-well flex items-center justify-between gap-2 rounded-full px-3 py-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${isOnline ? 'bg-[#eb5e28]' : 'bg-[#877962] dark:bg-[#928c84]'}`} aria-hidden="true" />
            <span className="truncate text-[11px] font-medium text-[#403d39] dark:text-[#b6b2ad]">
              {t.shell.indexedDb} {isOnline ? t.status.online : t.status.savedLocal}
            </span>
          </div>
          <span className="font-mono-tabular shrink-0 text-[10px] text-[#6a655e] dark:text-[#928c84]">{session?.id || '—'}</span>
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
          collapsed ? 'w-0 border-r-0' : 'w-60 border-r border-[#e0dcd4] dark:border-[#34312e]'
        }`}
      >
        <div className="h-full w-60">{sidebarBody}</div>
      </aside>

      {open && (
        <div id="bc-sidebar-mobile" className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <button type="button" aria-label="Close navigation menu" onClick={onClose} className="fixed inset-0 bg-[#252422]/40 backdrop-blur-[1px] dark:bg-black/70" />
          <aside className="relative z-10 h-full w-64 max-w-[82vw] border-r border-[#e0dcd4] dark:border-[#34312e]">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
}
