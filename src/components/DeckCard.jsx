import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';

const ACCENT_THEMES = {
  emerald: {
    cardBorder:
      'border-[#059669]/35 hover:border-[#059669]/60 dark:border-[#34D399]/32 dark:hover:border-[#34D399]/60',
    cardBg:
      'bg-gradient-to-b from-[#ECFDF5]/88 via-white/76 to-white/68 dark:from-[#0B3325]/62 dark:via-[#171920]/62 dark:to-[#111319]/68',
    topBar: 'from-[#059669] via-[#10B981] to-[#6EE7B7]',
    headerBg:
      'border-[#059669]/18 bg-white/35 dark:border-[#34D399]/20 dark:bg-[#10B981]/[0.09]',
    iconBox:
      'bg-gradient-to-b from-[#10B981] to-[#059669] text-white border-[#059669]/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:from-[#34D399] dark:to-[#10B981] dark:text-[#052E16]',
    badge:
      'border-[#059669]/30 bg-gradient-to-b from-[#10B981]/20 to-[#059669]/10 text-[#047857] dark:border-[#6EE7B7]/30 dark:from-[#10B981]/25 dark:to-[#10B981]/10 dark:text-[#6EE7B7]',
    dot: 'bg-[#059669] dark:bg-[#34D399]',
    pillCheck: 'text-[#059669] dark:text-[#34D399]',
    pillBorder:
      'border-[#059669]/22 bg-white/65 text-[#065F46] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:border-[#34D399]/22 dark:bg-white/[0.06] dark:text-[#A7F3D0] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]',
    footerLink: 'text-[#047857] dark:text-[#34D399]',
    focusRing: 'focus-visible:ring-[#059669]/40 dark:focus-visible:ring-[#10B981]/40',
  },
  sky: {
    cardBorder:
      'border-[#0284C7]/35 hover:border-[#0284C7]/60 dark:border-[#38BDF8]/32 dark:hover:border-[#38BDF8]/60',
    cardBg:
      'bg-gradient-to-b from-[#E0F2FE]/86 via-white/76 to-white/68 dark:from-[#0C2B42]/64 dark:via-[#171920]/62 dark:to-[#111319]/68',
    topBar: 'from-[#0284C7] via-[#0EA5E9] to-[#7DD3FC]',
    headerBg:
      'border-[#0284C7]/18 bg-white/35 dark:border-[#38BDF8]/20 dark:bg-[#38BDF8]/[0.09]',
    iconBox:
      'bg-gradient-to-b from-[#0EA5E9] to-[#0284C7] text-white border-[#0284C7]/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:from-[#7DD3FC] dark:to-[#38BDF8] dark:text-[#082F49]',
    badge:
      'border-[#0284C7]/30 bg-gradient-to-b from-[#38BDF8]/22 to-[#0284C7]/10 text-[#0369A1] dark:border-[#7DD3FC]/30 dark:from-[#38BDF8]/24 dark:to-[#38BDF8]/10 dark:text-[#BAE6FD]',
    dot: 'bg-[#0284C7] dark:bg-[#38BDF8]',
    pillCheck: 'text-[#0284C7] dark:text-[#38BDF8]',
    pillBorder:
      'border-[#0284C7]/22 bg-white/65 text-[#075985] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:border-[#38BDF8]/22 dark:bg-white/[0.06] dark:text-[#BAE6FD] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]',
    footerLink: 'text-[#0369A1] dark:text-[#7DD3FC]',
    focusRing: 'focus-visible:ring-[#0284C7]/40 dark:focus-visible:ring-[#38BDF8]/40',
  },
  amber: {
    cardBorder:
      'border-[#D97706]/35 hover:border-[#D97706]/60 dark:border-[#F59E0B]/32 dark:hover:border-[#F59E0B]/60',
    cardBg:
      'bg-gradient-to-b from-[#FEF3C7]/82 via-white/76 to-white/68 dark:from-[#382609]/64 dark:via-[#171920]/62 dark:to-[#111319]/68',
    topBar: 'from-[#D97706] via-[#F59E0B] to-[#FDE68A]',
    headerBg:
      'border-[#D97706]/18 bg-white/35 dark:border-[#F59E0B]/20 dark:bg-[#F59E0B]/[0.09]',
    iconBox:
      'bg-gradient-to-b from-[#F59E0B] to-[#D97706] text-white border-[#D97706]/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:from-[#FCD34D] dark:to-[#F59E0B] dark:text-[#1C1404]',
    badge:
      'border-[#D97706]/30 bg-gradient-to-b from-[#FBBF24]/24 to-[#D97706]/10 text-[#B45309] dark:border-[#FDE68A]/30 dark:from-[#F59E0B]/24 dark:to-[#F59E0B]/10 dark:text-[#FDE68A]',
    dot: 'bg-[#D97706] dark:bg-[#FBBF24]',
    pillCheck: 'text-[#D97706] dark:text-[#FBBF24]',
    pillBorder:
      'border-[#D97706]/22 bg-white/65 text-[#92400E] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:border-[#F59E0B]/22 dark:bg-white/[0.06] dark:text-[#FDE68A] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]',
    footerLink: 'text-[#B45309] dark:text-[#FCD34D]',
    focusRing: 'focus-visible:ring-[#D97706]/40 dark:focus-visible:ring-[#F59E0B]/40',
  },
};

/**
 * Apple Liquid Glass tinted dossier card for the Landing fanned deck.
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
      className={`bc-deck-card group relative flex h-full flex-col overflow-hidden rounded-[22px] border text-left backdrop-blur-xl backdrop-saturate-150 focus-visible:outline-none focus-visible:ring-2 ${theme.cardBorder} ${theme.cardBg} ${theme.focusRing} ${
        featured
          ? 'shadow-[inset_0_1px_0_rgba(255,255,255,0.92),inset_0_-1px_0_rgba(5,150,105,0.08),0_22px_48px_-18px_rgba(5,150,105,0.28)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.24),inset_0_-1px_0_rgba(255,255,255,0.05),0_26px_54px_-22px_rgba(0,0,0,0.88)]'
          : 'shadow-[inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-1px_0_rgba(15,23,42,0.06),0_16px_36px_-18px_rgba(15,23,42,0.18)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.2),inset_0_-1px_0_rgba(255,255,255,0.04),0_20px_44px_-20px_rgba(0,0,0,0.8)]'
      } ${className}`}
    >
      {/* Crisp top gradient accent bar */}
      <div
        aria-hidden="true"
        className={`h-[3px] w-full bg-gradient-to-r ${theme.topBar}`}
      />

      {/* Band 1: Frosted Header */}
      <div
        className={`flex items-center justify-between gap-3 border-b px-5 py-3 backdrop-blur-md ${theme.headerBg}`}
      >
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${theme.iconBox}`}
          >
            <Icon className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
          </span>
          <span className="font-mono-tabular text-xs font-semibold text-[#09090B] dark:text-[#FAFAFA]">
            {moduleLabel}
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap backdrop-blur-md ${theme.badge}`}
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
        <p className="mt-1.5 text-[13px] text-[#3F3F46] dark:text-[#D4D4D8]">
          {subtitle}
        </p>
      </div>

      {/* Band 3: Modular Data Slot */}
      <div className="px-5 pt-4">{children}</div>

      {/* Band 4: Capsule Liquid Glass Tags + Action Footer */}
      <div className="mt-auto px-5 pb-5 pt-4">
        <div className="flex flex-wrap gap-1.5">
          {pills.map((pill) => (
            <span
              key={pill}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-md ${theme.pillBorder}`}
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
          className={`mt-4 flex items-center justify-between border-t border-black/[0.08] pt-3 text-xs font-semibold dark:border-white/[0.1] ${theme.footerLink}`}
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
