import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';

const ACCENT_THEMES = {
  emerald: {
    cardBorder: 'border-[#f39f7e] hover:border-[#eb5e28] dark:border-[#97350e] dark:hover:border-[#ef7f53]',
    cardBg: 'bg-gradient-to-b from-[#fbdfd4]/65 via-[#fffcf2] to-[#fffefc] dark:from-[#321205]/70 dark:via-[#252422] dark:to-[#161615]',
    topBar: 'from-[#eb5e28] via-[#ef7f53] to-[#f7bfa9] dark:from-[#ca4713] dark:via-[#eb5e28] dark:to-[#f39f7e]',
    headerBg: 'border-[#f7bfa9]/80 bg-[#fbdfd4]/40 dark:border-[#652309] dark:bg-[#1e1d1b]/70',
    iconBox: 'bg-[#eb5e28] text-[#fffcf2] border-[#ca4713] dark:bg-[#eb5e28] dark:text-[#fffcf2] dark:border-[#ef7f53]',
    badge: 'border-[#f39f7e] bg-[#fbdfd4] text-[#97350e] dark:border-[#97350e] dark:bg-[#321205] dark:text-[#f7bfa9]',
    dot: 'bg-[#eb5e28] dark:bg-[#ef7f53]',
    pillCheck: 'text-[#eb5e28] dark:text-[#ef7f53]',
    pillBorder: 'border-[#f39f7e]/70 bg-[#fffdf6] text-[#403d39] dark:border-[#652309] dark:bg-[#161615] dark:text-[#dbd9d6]',
    footerLink: 'text-[#ca4713] dark:text-[#f39f7e]',
  },
  sky: {
    cardBorder: 'border-[#d6d0c6] hover:border-[#ab9f8b] dark:border-[#403d39] dark:hover:border-[#928c84]',
    cardBg: 'bg-gradient-to-b from-[#f5f3f1] via-[#fffcf2] to-[#fffefc] dark:from-[#34312e] dark:via-[#252422] dark:to-[#161615]',
    topBar: 'from-[#ccc5b9] via-[#ab9f8b] to-[#e0dcd4] dark:from-[#403d39] dark:via-[#6a655e] dark:to-[#928c84]',
    headerBg: 'border-[#e0dcd4] bg-[#eae8e3]/60 dark:border-[#403d39] dark:bg-[#1e1d1b]/75',
    iconBox: 'bg-[#403d39] text-[#fffcf2] border-[#252422] dark:bg-[#403d39] dark:text-[#fffcf2] dark:border-[#6a655e]',
    badge: 'border-[#ccc5b9] bg-[#eae8e3] text-[#403d39] dark:border-[#6a655e] dark:bg-[#272523] dark:text-[#dbd9d6]',
    dot: 'bg-[#6a655e] dark:bg-[#ccc5b9]',
    pillCheck: 'text-[#6a655e] dark:text-[#ccc5b9]',
    pillBorder: 'border-[#d6d0c6] bg-[#fffefc] text-[#403d39] dark:border-[#403d39] dark:bg-[#161615] dark:text-[#b6b2ad]',
    footerLink: 'text-[#403d39] dark:text-[#dbd9d6]',
  },
  amber: {
    cardBorder: 'border-[#d6d0c6] hover:border-[#eb5e28]/60 dark:border-[#403d39] dark:hover:border-[#eb5e28]/70',
    cardBg: 'bg-gradient-to-b from-[#eae8e3]/75 via-[#fffdf6] to-[#fffefc] dark:from-[#272523] dark:via-[#1e1d1b] dark:to-[#161615]',
    topBar: 'from-[#403d39] via-[#877962] to-[#ef7f53] dark:from-[#403d39] dark:via-[#6a655e] dark:to-[#eb5e28]',
    headerBg: 'border-[#e0dcd4] bg-[#f5f3f1]/80 dark:border-[#34312e] dark:bg-[#1e1d1b]/80',
    iconBox: 'bg-[#252422] text-[#fffcf2] border-[#252422] dark:bg-[#34312e] dark:text-[#fffcf2] dark:border-[#6a655e]',
    badge: 'border-dashed border-[#ca4713]/70 bg-[#fbdfd4]/65 text-[#652309] dark:border-[#ef7f53]/70 dark:bg-[#321205]/80 dark:text-[#f7bfa9]',
    dot: 'bg-[#eb5e28] dark:bg-[#f39f7e]',
    pillCheck: 'text-[#ca4713] dark:text-[#f39f7e]',
    pillBorder: 'border-[#e0dcd4] bg-[#fffefc] text-[#403d39] dark:border-[#34312e] dark:bg-[#161615] dark:text-[#ccc5b9]',
    footerLink: 'text-[#252422] dark:text-[#fffcf2]',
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
      className={`bc-deck-card group relative flex h-full flex-col overflow-hidden rounded-[20px] border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] ${theme.cardBorder} ${theme.cardBg} ${
        featured
          ? 'shadow-[0_18px_40px_-20px_rgba(37,36,34,0.2)] dark:shadow-[inset_0_1px_0_rgba(255,252,242,0.12),0_24px_52px_-20px_rgba(7,7,7,0.9)]'
          : 'shadow-[0_10px_26px_-16px_rgba(37,36,34,0.14)] dark:shadow-[inset_0_1px_0_rgba(255,252,242,0.08),0_20px_40px_-20px_rgba(7,7,7,0.85)]'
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
