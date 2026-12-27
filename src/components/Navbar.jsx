import { useLocation } from 'react-router-dom';
import { Menu, PanelLeft } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import ThemeToggle from './ThemeToggle';
import { BrandMark } from './BrandLogo';
import { ROUTE_TITLES } from './Sidebar';

/**
 * Minimal top bar matching the quiet hairline chrome of the bottom-right reference.
 */
export default function Navbar({ onOpenSidebar, isOnline }) {
  const { lang, setLang, t } = useI18n();
  const { pathname } = useLocation();
  const pageTitle = ROUTE_TITLES[pathname] || 'Overview';

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#E4E4E7] bg-[#F6F6F7]/90 px-4 backdrop-blur-sm sm:px-6 dark:border-[#222226] dark:bg-[#0A0A0B]/90">
      {/* Left: Mobile drawer button + current view title */}
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open navigation menu"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#64748B] transition-colors hover:text-[#18181B] lg:hidden dark:border-[#222226] dark:bg-[#141417] dark:text-[#8A8A93] dark:hover:text-[#F4F4F5]"
        >
          <Menu className="h-4 w-4" strokeWidth={1.5} />
        </button>

        <BrandMark className="h-5 w-auto lg:hidden" />

        <PanelLeft
          className="hidden h-4 w-4 shrink-0 text-[#64748B] lg:block dark:text-[#8A8A93]"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <span className="truncate text-[13px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
          {pageTitle}
        </span>
      </div>

      {/* Right: Sync dot pill, EN/HI toggle, ThemeToggle */}
      <div className="flex items-center gap-2">
        <span
          title={isOnline ? t.status.online : t.status.offline}
          aria-live="polite"
          className={`hidden h-7 items-center gap-2 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap sm:inline-flex ${
            isOnline
              ? 'border-[#E4E4E7] bg-white text-[#64748B] dark:border-[#222226] dark:bg-[#141417] dark:text-[#8A8A93]'
              : 'border-[#D97706]/40 bg-[#D97706]/10 text-[#92400E] dark:border-[#F59E0B]/30 dark:bg-[#F59E0B]/10 dark:text-[#FCD34D]'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isOnline
                ? 'bg-[#059669] dark:bg-[#10B981]'
                : 'bg-[#D97706] dark:bg-[#F59E0B]'
            }`}
            aria-hidden="true"
          />
          <span>{isOnline ? t.status.online : t.status.savedLocal}</span>
        </span>

        <div
          role="group"
          aria-label="Language"
          className="inline-flex h-7 items-center rounded-md border border-[#E4E4E7] bg-white p-0.5 dark:border-[#222226] dark:bg-[#141417]"
        >
          <button
            type="button"
            onClick={() => setLang('en')}
            aria-pressed={lang === 'en'}
            className={`inline-flex h-full items-center rounded px-2 text-[11px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 ${
              lang === 'en'
                ? 'bg-[#18181B] text-white dark:bg-[#F4F4F5] dark:text-[#0A0A0B]'
                : 'text-[#64748B] hover:text-[#18181B] dark:text-[#8A8A93] dark:hover:text-[#F4F4F5]'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => setLang('hi')}
            aria-pressed={lang === 'hi'}
            className={`inline-flex h-full items-center rounded px-2 text-[11px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 ${
              lang === 'hi'
                ? 'bg-[#18181B] text-white dark:bg-[#F4F4F5] dark:text-[#0A0A0B]'
                : 'text-[#64748B] hover:text-[#18181B] dark:text-[#8A8A93] dark:hover:text-[#F4F4F5]'
            }`}
          >
            हिं
          </button>
        </div>

        <ThemeToggle />
      </div>
    </header>
  );
}
