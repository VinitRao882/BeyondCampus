import { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Settings,
  Terminal,
  ClipboardCheck,
  Users,
  ShieldCheck,
  Sun,
  Moon,
  Languages,
  LogOut,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../hooks/useI18n';
import ProfileAvatar from './ProfileAvatar';
import { formatCompactId } from '../services/profileStorage';

export default function ProfileMenu({ compact = false }) {
  const { session, profile, profileCompletion, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();
  const { lang, toggleLang, t } = useI18n();
  const navigate = useNavigate();
  const rawId = useId();
  const menuId = `bc-profile-menu-${rawId.replace(/:/g, '')}`;
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const [open, setOpen] = useState(false);

  const supportsAnchor =
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('position-area: block-end');

  useEffect(() => {
    const pop = popoverRef.current;
    const trigger = triggerRef.current;
    if (!pop || !trigger) return undefined;

    const placeFallback = () => {
      if (supportsAnchor) return;
      const rect = trigger.getBoundingClientRect();
      const width = Math.min(288, window.innerWidth - 16);
      const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
      const estimatedHeight = 420;
      const openAbove = rect.bottom + estimatedHeight > window.innerHeight && rect.top > estimatedHeight / 2;
      pop.style.position = 'fixed';
      pop.style.inset = 'auto';
      pop.style.margin = '0';
      pop.style.width = `${width}px`;
      pop.style.left = `${left}px`;
      if (openAbove) {
        pop.style.top = 'auto';
        pop.style.bottom = `${window.innerHeight - rect.top + 8}px`;
      } else {
        pop.style.bottom = 'auto';
        pop.style.top = `${rect.bottom + 8}px`;
      }
    };

    const handleToggle = (event) => {
      const nextOpen = event.newState === 'open';
      setOpen(nextOpen);
      if (nextOpen) {
        placeFallback();
      }
    };

    pop.addEventListener('toggle', handleToggle);
    window.addEventListener('resize', placeFallback);
    return () => {
      pop.removeEventListener('toggle', handleToggle);
      window.removeEventListener('resize', placeFallback);
    };
  }, [supportsAnchor]);

  if (!session) return null;

  const displayName = profile?.fullName || session.fullName || session.id;
  const handle = profile?.handle ? `@${profile.handle}` : session.email;
  const roleLabel = t.authPage.roles[session.role]?.label || session.role;

  const workspaceLink =
    session.role === 'reviewer' || session.role === 'admin'
      ? { to: '/reviewer/console', label: t.shell.navItems.reviewer, Icon: ClipboardCheck }
      : session.role === 'recruiter'
      ? { to: '/recruiter/dashboard', label: t.shell.navItems.dashboard, Icon: Users }
      : { to: '/candidate/dashboard', label: t.shell.navItems.candidateDashboard, Icon: Terminal };

  const closeMenu = () => {
    const pop = popoverRef.current;
    if (pop && typeof pop.hidePopover === 'function') {
      try {
        if (pop.matches(':popover-open')) pop.hidePopover();
      } catch {
        pop.hidePopover();
      }
    }
  };

  const handleTriggerKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const pop = popoverRef.current;
      if (!pop) return;
      try {
        if (!pop.matches(':popover-open')) pop.showPopover();
      } catch {
        // Fallback already open
      }
      requestAnimationFrame(() => {
        const first = pop.querySelector('a, button:not(:disabled)');
        first?.focus();
      });
    }
  };

  const handlePanelKeyDown = (event) => {
    const pop = popoverRef.current;
    if (!pop) return;
    if (event.key === 'Escape') {
      event.stopPropagation();
      closeMenu();
      triggerRef.current?.focus();
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const items = [...pop.querySelectorAll('a[href], button:not(:disabled)')];
    if (items.length === 0) return;
    const currentIdx = items.indexOf(document.activeElement);
    event.preventDefault();
    if (event.key === 'Home') items[0].focus();
    else if (event.key === 'End') items[items.length - 1].focus();
    else if (event.key === 'ArrowDown') items[(currentIdx + 1) % items.length].focus();
    else items[(currentIdx - 1 + items.length) % items.length].focus();
  };

  const handleSignOut = async () => {
    closeMenu();
    await signOut();
    toast.info(t.toasts.signedOutTitle, t.toasts.signedOutMsg);
    navigate('/');
  };

  const handleTriggerClick = () => {
    const pop = popoverRef.current;
    if (!pop) return;
    if (typeof pop.togglePopover === 'function') return; // Handled natively by popovertarget
    setOpen((prev) => !prev);
  };

  return (
    <div className="relative inline-flex items-center">
      <button
        ref={triggerRef}
        type="button"
        {...{ popovertarget: menuId }}
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`${t.profile.menuLabel}: ${displayName}`}
        onClick={handleTriggerClick}
        onKeyDown={handleTriggerKeyDown}
        className={`bc-profile-trigger inline-flex h-9 items-center gap-2 rounded-full border border-[#d6d0c6] bg-[#fffefc] pl-1 pr-2.5 text-left transition-[background-color,border-color,transform] duration-150 hover:border-[#ab9f8b] hover:bg-[#fffcf2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] active:scale-[0.98] dark:border-[#403d39] dark:bg-[#252422] dark:hover:border-[#6a655e] dark:hover:bg-[#34312e] ${
          open ? 'border-[#eb5e28] ring-2 ring-[#eb5e28]/25 dark:border-[#eb5e28]' : ''
        }`}
      >
        <ProfileAvatar
          src={profile?.avatarDataUrl}
          preset={profile?.avatarPreset}
          name={displayName}
          fallback={session.id}
          size="xs"
        />
        {!compact && (
          <span className="hidden max-w-[116px] truncate text-xs font-medium text-[#252422] sm:inline dark:text-[#fffcf2]">
            {displayName.split(' ')[0]}
          </span>
        )}
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#6a655e] transition-transform duration-150 dark:text-[#928c84] ${
            open ? 'rotate-180 text-[#eb5e28]' : ''
          }`}
          strokeWidth={1.7}
          aria-hidden="true"
        />
      </button>

      <div
        ref={popoverRef}
        id={menuId}
        {...{ popover: 'auto' }}
        onKeyDown={handlePanelKeyDown}
        className="bc-profile-popover w-72 overflow-hidden rounded-2xl border border-[#d6d0c6] bg-[#fffefc] text-[#252422] shadow-[0_18px_40px_-16px_rgba(37,36,34,0.22)] dark:border-[#403d39] dark:bg-[#1e1d1b] dark:text-[#fffcf2] dark:shadow-[inset_0_1px_0_rgba(255,252,242,0.06),0_24px_48px_-16px_rgba(0,0,0,0.85)]"
      >
        <div className="border-b border-[#e0dcd4] bg-[#f5f3f1] p-4 dark:border-[#34312e] dark:bg-[#161615]">
          <div className="flex items-start gap-3">
            <ProfileAvatar
              src={profile?.avatarDataUrl}
              preset={profile?.avatarPreset}
              name={displayName}
              fallback={session.id}
              size="md"
            />
            <div className="min-w-0 flex-1">
              <p className="font-display truncate text-sm font-semibold text-[#252422] dark:text-[#fffcf2]">
                {displayName}
              </p>
              <p className="truncate text-xs text-[#6a655e] dark:text-[#928c84]">{handle}</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d6d0c6] bg-[#fffefc] px-2 py-0.5 text-[10px] font-medium text-[#403d39] dark:border-[#403d39] dark:bg-[#252422] dark:text-[#dbd9d6]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#eb5e28]" aria-hidden="true" />
                  {roleLabel}
                </span>
                <span title={session.id} className="font-mono-tabular text-[10px] font-medium text-[#6a655e] dark:text-[#928c84]">
                  {formatCompactId(session.id)}
                </span>
              </div>
            </div>
          </div>

          <Link
            to="/profile"
            onClick={closeMenu}
            className="mt-3 flex h-8 w-full items-center justify-between rounded-full border border-[#d6d0c6] bg-[#fffefc] px-3 text-xs font-medium text-[#252422] transition-colors hover:border-[#eb5e28] hover:text-[#ca4713] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] dark:border-[#403d39] dark:bg-[#252422] dark:text-[#fffcf2] dark:hover:border-[#ef7f53] dark:hover:text-[#f39f7e]"
          >
            <span>{t.profile.viewEditLink}</span>
            <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-[#6a655e] dark:text-[#928c84]">
              {profileCompletion}%
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            </span>
          </Link>
        </div>

        <div className="p-2">
          <Link
            to="/profile"
            onClick={closeMenu}
            className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-normal text-[#252422] transition-colors hover:bg-[#eae8e3] focus-visible:bg-[#eae8e3] focus-visible:outline-none dark:text-[#fffcf2] dark:hover:bg-[#2a2825] dark:focus-visible:bg-[#2a2825]"
          >
            <User className="h-4 w-4 shrink-0 text-[#6a655e] dark:text-[#928c84]" strokeWidth={1.6} aria-hidden="true" />
            <span>{t.profile.menuMyProfile}</span>
          </Link>

          <Link
            to={workspaceLink.to}
            onClick={closeMenu}
            className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-normal text-[#252422] transition-colors hover:bg-[#eae8e3] focus-visible:bg-[#eae8e3] focus-visible:outline-none dark:text-[#fffcf2] dark:hover:bg-[#2a2825] dark:focus-visible:bg-[#2a2825]"
          >
            <workspaceLink.Icon className="h-4 w-4 shrink-0 text-[#6a655e] dark:text-[#928c84]" strokeWidth={1.6} aria-hidden="true" />
            <span>{workspaceLink.label}</span>
          </Link>

          <Link
            to="/verify"
            onClick={closeMenu}
            className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-normal text-[#252422] transition-colors hover:bg-[#eae8e3] focus-visible:bg-[#eae8e3] focus-visible:outline-none dark:text-[#fffcf2] dark:hover:bg-[#2a2825] dark:focus-visible:bg-[#2a2825]"
          >
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#6a655e] dark:text-[#928c84]" strokeWidth={1.6} aria-hidden="true" />
            <span>{t.shell.navItems.verify}</span>
          </Link>

          <Link
            to="/profile?tab=preferences"
            onClick={closeMenu}
            className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-normal text-[#252422] transition-colors hover:bg-[#eae8e3] focus-visible:bg-[#eae8e3] focus-visible:outline-none dark:text-[#fffcf2] dark:hover:bg-[#2a2825] dark:focus-visible:bg-[#2a2825]"
          >
            <Settings className="h-4 w-4 shrink-0 text-[#6a655e] dark:text-[#928c84]" strokeWidth={1.6} aria-hidden="true" />
            <span>{t.profile.tabPreferences}</span>
          </Link>
        </div>

        <hr aria-hidden="true" className="border-t border-[#e0dcd4] dark:border-[#34312e]" />

        <div className="p-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex h-9 w-full items-center justify-between gap-2.5 rounded-lg px-2.5 text-[13px] font-normal text-[#252422] transition-colors hover:bg-[#eae8e3] focus-visible:bg-[#eae8e3] focus-visible:outline-none dark:text-[#fffcf2] dark:hover:bg-[#2a2825] dark:focus-visible:bg-[#2a2825]"
          >
            <span className="flex items-center gap-2.5">
              {theme === 'dark' ? (
                <Moon className="h-4 w-4 shrink-0 text-[#6a655e] dark:text-[#928c84]" strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <Sun className="h-4 w-4 shrink-0 text-[#6a655e] dark:text-[#928c84]" strokeWidth={1.6} aria-hidden="true" />
              )}
              <span>{t.profile.appearanceLabel}</span>
            </span>
            <span className="font-mono-tabular text-[11px] text-[#6a655e] dark:text-[#928c84]">
              {theme === 'dark' ? t.profile.darkLabel : t.profile.lightLabel}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleLang}
            className="flex h-9 w-full items-center justify-between gap-2.5 rounded-lg px-2.5 text-[13px] font-normal text-[#252422] transition-colors hover:bg-[#eae8e3] focus-visible:bg-[#eae8e3] focus-visible:outline-none dark:text-[#fffcf2] dark:hover:bg-[#2a2825] dark:focus-visible:bg-[#2a2825]"
          >
            <span className="flex items-center gap-2.5">
              <Languages className="h-4 w-4 shrink-0 text-[#6a655e] dark:text-[#928c84]" strokeWidth={1.6} aria-hidden="true" />
              <span>{t.footer.langLabel}</span>
            </span>
            <span className="font-mono-tabular text-[11px] text-[#6a655e] dark:text-[#928c84]">
              {lang === 'hi' ? 'हिन्दी' : 'English'}
            </span>
          </button>
        </div>

        <hr aria-hidden="true" className="border-t border-[#e0dcd4] dark:border-[#34312e]" />

        <div className="p-2">
          <button
            type="button"
            onClick={handleSignOut}
            className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium text-[#97350e] transition-colors hover:bg-[#fbdfd4] focus-visible:bg-[#fbdfd4] focus-visible:outline-none dark:text-[#f7bfa9] dark:hover:bg-[#321205] dark:focus-visible:bg-[#321205]"
          >
            <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
            <span>{t.shell.signOut}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
