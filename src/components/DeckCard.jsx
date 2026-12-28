import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';

// Solid, opaque surfaces in both light and dark modes so the interactive
// background grid never bleeds through cards during hover or fan transitions.
const ACCENT_THEMES = {
  emerald: {
    cardBorder:
      'border-[#f39f7e] hover:border-[#eb5e28] dark:border-[#7c2d12] dark:hover:border-[#ef7f53]',
    cardBg:
      'bg-gradient-to-b from-[#fce8df] via-[#fffcf2] to-[#fffefc] dark:from-[#261710] dark:via-[#1e1d1b] dark:to-[#161615]',
    topBar:
      'from-[#eb5e28] via-[#ef7f53] to-[#f7bfa9] dark:from-[#ca4713] dark:via-[#eb5e28] dark:to-[#f39f7e]',
    headerBg:
      'border-[#f3cfc0] bg-[#fae3d9] dark:border-[#4b2314] dark:bg-[#231510]',
    iconBox:
      'bg-[#eb5e28] text-[#fffcf2] border-[#ca4713] dark:bg-[#eb5e28] dark:text-[#fffcf2] dark:border-[#ef7f53]',
    badge:
      'border-[#f39f7e] bg-[#fbdfd4] text-[#97350e] dark:border-[#97350e] dark:bg-[#321205] dark:text-[#f7bfa9]',
    dot: 'bg-[#eb5e28] dark:bg-[#ef7f53]',
    pillCheck: 'text-[#eb5e28] dark:text-[#ef7f53]',
    pillBorder:
      'border-[#f39f7e]/70 bg-[#fffdf6] text-[#403d39] dark:border-[#652309] dark:bg-[#1a1816] dark:text-[#dbd9d6]',
    footerLink: 'text-[#ca4713] dark:text-[#f39f7e]',
    hoverRing:
      'hover:shadow-[0_22px_48px_-18px_rgba(37,36,34,0.22)] dark:hover:shadow-[inset_0_1px_0_rgba(255,252,242,0.16),0_0_0_1px_rgba(239,127,83,0.28),0_26px_54px_-18px_rgba(0,0,0,0.95)]',
  },
  sky: {
    cardBorder:
      'border-[#d6d0c6] hover:border-[#877962] dark:border-[#3c3935] dark:hover:border-[#8b857e]',
    cardBg:
      'bg-gradient-to-b from-[#f3f0ec] via-[#fffcf2] to-[#fffefc] dark:from-[#262422] dark:via-[#1e1d1b] dark:to-[#161615]',
    topBar:
      'from-[#ccc5b9] via-[#ab9f8b] to-[#e0dcd4] dark:from-[#403d39] dark:via-[#6a655e] dark:to-[#928c84]',
    headerBg:
      'border-[#e0dcd4] bg-[#ece9e4] dark:border-[#3c3935] dark:bg-[#22201e]',
    iconBox:
      'bg-[#403d39] text-[#fffcf2] border-[#252422] dark:bg-[#3a3733] dark:text-[#fffcf2] dark:border-[#6a655e]',
    badge:
      'border-[#ccc5b9] bg-[#eae8e3] text-[#403d39] dark:border-[#5c5852] dark:bg-[#2a2825] dark:text-[#dbd9d6]',
    dot: 'bg-[#6a655e] dark:bg-[#ccc5b9]',
    pillCheck: 'text-[#6a655e] dark:text-[#ccc5b9]',
    pillBorder:
      'border-[#d6d0c6] bg-[#fffefc] text-[#403d39] dark:border-[#3c3935] dark:bg-[#1a1816] dark:text-[#c7c3bd]',
    footerLink: 'text-[#403d39] dark:text-[#e6e3dd]',
    hoverRing:
      'hover:shadow-[0_22px_48px_-18px_rgba(37,36,34,0.2)] dark:hover:shadow-[inset_0_1px_0_rgba(255,252,242,0.14),0_0_0_1px_rgba(182,178,173,0.2),0_26px_54px_-18px_rgba(0,0,0,0.95)]',
  },
  amber: {
    cardBorder:
      'border-[#d6d0c6] hover:border-[#eb5e28]/70 dark:border-[#3c3935] dark:hover:border-[#eb5e28]/75',
    cardBg:
      'bg-gradient-to-b from-[#edeae5] via-[#fffdf6] to-[#fffefc] dark:from-[#24211f] dark:via-[#1c1b19] dark:to-[#161615]',
    topBar:
      'from-[#403d39] via-[#877962] to-[#ef7f53] dark:from-[#403d39] dark:via-[#6a655e] dark:to-[#eb5e28]',
    headerBg:
      'border-[#e0dcd4] bg-[#eeebe6] dark:border-[#34312e] dark:bg-[#201e1c]',
    iconBox:
      'bg-[#252422] text-[#fffcf2] border-[#252422] dark:bg-[#34312e] dark:text-[#fffcf2] dark:border-[#6a655e]',
    badge:
      'border-dashed border-[#ca4713]/70 bg-[#fbdfd4] text-[#652309] dark:border-[#ef7f53]/70 dark:bg-[#321205] dark:text-[#f7bfa9]',
    dot: 'bg-[#eb5e28] dark:bg-[#f39f7e]',
    pillCheck: 'text-[#ca4713] dark:text-[#f39f7e]',
    pillBorder:
      'border-[#e0dcd4] bg-[#fffefc] text-[#403d39] dark:border-[#34312e] dark:bg-[#1a1816] dark:text-[#ccc5b9]',
    footerLink: 'text-[#252422] dark:text-[#fffcf2]',
    hoverRing:
      'hover:shadow-[0_22px_48px_-18px_rgba(37,36,34,0.2)] dark:hover:shadow-[inset_0_1px_0_rgba(255,252,242,0.14),0_0_0_1px_rgba(235,94,40,0.22),0_26px_54px_-18px_rgba(0,0,0,0.95)]',
  },
};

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
      className={`bc-deck-card group relative flex h-full flex-col overflow-hidden rounded-[20px] border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] ${theme.cardBorder} ${theme.cardBg} ${theme.hoverRing} ${
        featured
          ? 'shadow-[0_18px_40px_-20px_rgba(37,36,34,0.2)] dark:shadow-[inset_0_1px_0_rgba(255,252,242,0.1),0_22px_48px_-20px_rgba(0,0,0,0.92)]'
          : 'shadow-[0_10px_26px_-16px_rgba(37,36,34,0.14)] dark:shadow-[inset_0_1px_0_rgba(255,252,242,0.06),0_18px_40px_-20px_rgba(0,0,0,0.88)]'
      } ${className}`}
    >
      <div aria-hidden="true" className={`h-[3px] w-full bg-gradient-to-r ${theme.topBar}`} />

      <div className={`flex items-center justify-between gap-3 border-b px-5 py-3 ${theme.headerBg}`}>
        <div className="flex items-center gap-2.5">
          <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${theme.iconBox}`}>
            <Icon className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
          </span>
          <span className="font-mono-tabular text-xs font-semibold text-[#252422] dark:text-[#fffcf2]">
            {moduleLabel}
          </span>
        </div>

        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${theme.badge}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${theme.dot}`} aria-hidden="true" />
          {badgeText}
        </span>
      </div>

      <div className="px-5 pt-5">
        <h2 className={`font-display font-semibold leading-snug tracking-[-0.02em] text-[#252422] dark:text-[#fffcf2] ${featured ? 'text-[19px]' : 'text-[17px]'}`}>
          {title}
        </h2>
        {note && <p className="font-serif-note mt-1 text-[13px] text-[#6a655e] dark:text-[#b6b2ad]">{note}</p>}
        <p className="mt-1.5 text-[13px] text-[#403d39] dark:text-[#ccc5b9]">{subtitle}</p>
      </div>

      <div className="px-5 pt-4">{children}</div>

      <div className="mt-auto px-5 pb-5 pt-4">
        <div className="flex flex-wrap gap-1.5">
          {pills.map((pill) => (
            <span key={pill} className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${theme.pillBorder}`}>
              <Check className={`h-2.5 w-2.5 shrink-0 ${theme.pillCheck}`} strokeWidth={2.25} aria-hidden="true" />
              <span>{pill}</span>
            </span>
          ))}
        </div>

        <div className={`mt-4 flex items-center justify-between border-t border-[#e0dcd4] pt-3 text-xs font-semibold dark:border-[#34312e] ${theme.footerLink}`}>
          <span>{action}</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1" strokeWidth={1.75} aria-hidden="true" />
        </div>
      </div>
    </Link>
  );
}
