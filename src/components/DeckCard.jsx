import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';

const ACCENT_THEMES = {
  emerald: {
    cardBorder:
      'border-[#059669]/30 hover:border-[#059669]/55 dark:border-[#10B981]/35 dark:hover:border-[#10B981]/60',
    cardBg:
      'bg-gradient-to-b from-[#ECFDF5] via-white to-white dark:from-[#0B261C] dark:via-[#141418] dark:to-[#141418]',
    topBar: 'from-[#059669] via-[#10B981] to-[#34D399]',
    headerBg:
      'border-[#059669]/15 bg-[#059669]/[0.07] dark:border-[#10B981]/20 dark:bg-[#10B981]/[0.1]',
    iconBox:
      'bg-[#059669] text-white border-[#059669]/30 dark:bg-[#10B981] dark:text-[#052E16] dark:border-[#10B981]/40',
    badge:
      'border-[#059669]/30 bg-[#059669]/10 text-[#047857] dark:border-[#10B981]/30 dark:bg-[#10B981]/15 dark:text-[#6EE7B7]',
    dot: 'bg-[#059669] dark:bg-[#34D399]',
    pillCheck: 'text-[#059669] dark:text-[#34D399]',
    pillBorder:
      'border-[#059669]/20 bg-[#ECFDF5]/70 text-[#065F46] dark:border-[#10B981]/20 dark:bg-[#10B981]/[0.08] dark:text-[#A7F3D0]',
    footerLink: 'text-[#047857] dark:text-[#34D399]',
    focusRing: 'focus-visible:ring-[#059669]/40 dark:focus-visible:ring-[#10B981]/40',
  },
  sky: {
    cardBorder:
      'border-[#0284C7]/30 hover:border-[#0284C7]/55 dark:border-[#38BDF8]/30 dark:hover:border-[#38BDF8]/55',
    cardBg:
      'bg-gradient-to-b from-[#F0F9FF] via-white to-white dark:from-[#0C2132] dark:via-[#141418] dark:to-[#141418]',
    topBar: 'from-[#0284C7] via-[#0EA5E9] to-[#38BDF8]',
    headerBg:
      'border-[#0284C7]/15 bg-[#0284C7]/[0.07] dark:border-[#38BDF8]/20 dark:bg-[#38BDF8]/[0.1]',
    iconBox:
      'bg-[#0284C7] text-white border-[#0284C7]/30 dark:bg-[#38BDF8] dark:text-[#082F49] dark:border-[#38BDF8]/40',
    badge:
      'border-[#0284C7]/30 bg-[#0284C7]/10 text-[#0369A1] dark:border-[#38BDF8]/30 dark:bg-[#38BDF8]/15 dark:text-[#7DD3FC]',
    dot: 'bg-[#0284C7] dark:bg-[#38BDF8]',
    pillCheck: 'text-[#0284C7] dark:text-[#38BDF8]',
    pillBorder:
      'border-[#0284C7]/20 bg-[#F0F9FF]/80 text-[#075985] dark:border-[#38BDF8]/20 dark:bg-[#38BDF8]/[0.08] dark:text-[#BAE6FD]',
    footerLink: 'text-[#0369A1] dark:text-[#38BDF8]',
    focusRing: 'focus-visible:ring-[#0284C7]/40 dark:focus-visible:ring-[#38BDF8]/40',
  },
  amber: {
    cardBorder:
      'border-[#D97706]/30 hover:border-[#D97706]/55 dark:border-[#F59E0B]/30 dark:hover:border-[#F59E0B]/55',
    cardBg:
      'bg-gradient-to-b from-[#FFFBEB] via-white to-white dark:from-[#291E0B] dark:via-[#141418] dark:to-[#141418]',
    topBar: 'from-[#D97706] via-[#F59E0B] to-[#FBBF24]',
    headerBg:
      'border-[#D97706]/15 bg-[#D97706]/[0.07] dark:border-[#F59E0B]/20 dark:bg-[#F59E0B]/[0.1]',
    iconBox:
      'bg-[#D97706] text-white border-[#D97706]/30 dark:bg-[#F59E0B] dark:text-[#1C1404] dark:border-[#F59E0B]/40',
    badge:
      'border-[#D97706]/30 bg-[#D97706]/10 text-[#B45309] dark:border-[#F59E0B]/30 dark:bg-[#F59E0B]/15 dark:text-[#FCD34D]',
    dot: 'bg-[#D97706] dark:bg-[#FBBF24]',
    pillCheck: 'text-[#D97706] dark:text-[#FBBF24]',
    pillBorder:
      'border-[#D97706]/20 bg-[#FFFBEB]/80 text-[#92400E] dark:border-[#F59E0B]/20 dark:bg-[#F59E0B]/[0.08] dark:text-[#FDE68A]',
    footerLink: 'text-[#B45309] dark:text-[#FBBF24]',
    focusRing: 'focus-visible:ring-[#D97706]/40 dark:focus-visible:ring-[#F59E0B]/40',
  },
};

/**
 * Redesigned gradient-accented dossier card for the Landing fanned deck.
 * Each card carries a restrained semantic top gradient band (sky, emerald, or amber).
 */
export default function DeckCard({
  to,
  Icon,
  moduleLabel,
  badgeText,
  accent = 'emerald',
  title,
  note,
  subtitle,
  children,
  pills = [],
  action,
  featured = false,
  className = '',
}) {
  const theme = ACCENT_THEMES[accent] || ACCENT_THEMES.emerald;

  return (
    <Link
      to={to}
      className={`bc-deck-card group relative flex h-full flex-col overflow-hidden rounded-2xl border text-left focus-visible:outline-none focus-visible:ring-2 ${theme.cardBorder} ${theme.cardBg} ${theme.focusRing} ${
        featured
          ? 'shadow-[0_18px_40px_-16px_rgba(5,150,105,0.22)] dark:shadow-[0_22px_46px_-20px_rgba(0,0,0,0.8)]'
          : 'shadow-[0_12px_30px_-16px_rgba(15,23,42,0.16)] dark:shadow-[0_18px_38px_-20px_rgba(0,0,0,0.72)]'
      } ${className}`}
    >
      {/* Crisp top gradient accent line */}
      <div
        aria-hidden="true"
        className={`h-[3px] w-full bg-gradient-to-r ${theme.topBar}`}
      />

      {/* Band 1: Tinted Module Header */}
      <div
        className={`flex items-center justify-between gap-3 border-b px-5 py-3 ${theme.headerBg}`}
      >
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${theme.iconBox}`}
          >
            <Icon className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
          </span>
          <span className="font-mono-tabular text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5]">
            {moduleLabel}
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${theme.badge}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${theme.dot}`} aria-hidden="true" />
          {badgeText}
        </span>
      </div>

      {/* Band 2: Identity & Summary */}
      <div className="px-5 pt-5">
        <h2
          className={`font-display font-semibold leading-snug tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] ${
            featured ? 'text-[19px]' : 'text-[17px]'
          }`}
        >
          {title}
        </h2>
        {note && (
          <p className="font-serif-note mt-1 text-[13px] text-[#52525B] dark:text-[#A1A1AA]">
            {note}
          </p>
        )}
        <p className="mt-1.5 text-[13px] text-[#3F3F46] dark:text-[#C4C4CE]">
          {subtitle}
        </p>
      </div>

      {/* Band 3: Modular Data Slot */}
      <div className="px-5 pt-4">{children}</div>

      {/* Band 4: Tinted Skill Tags + Action Footer */}
      <div className="mt-auto px-5 pb-5 pt-4">
        <div className="flex flex-wrap gap-1.5">
          {pills.map((pill) => (
            <span
              key={pill}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${theme.pillBorder}`}
            >
              <Check
                className={`h-2.5 w-2.5 shrink-0 ${theme.pillCheck}`}
                strokeWidth={2.25}
                aria-hidden="true"
              />
              <span>{pill}</span>
            </span>
          ))}
        </div>

        <div
          className={`mt-4 flex items-center justify-between border-t border-black/[0.08] pt-3 text-xs font-semibold dark:border-white/[0.08] ${theme.footerLink}`}
        >
          <span>{action}</span>
          <ArrowRight
            className="h-3.5 w-3.5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </div>
      </div>
    </Link>
  );
}
