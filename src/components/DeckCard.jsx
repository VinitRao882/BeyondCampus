import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';

const ACCENT_THEMES = {
  emerald: {
    cardBorder: 'border-[#3154bd]/50 hover:border-[#3154bd] dark:border-[#6f89da]/50 dark:hover:border-[#b7c4ec]',
    cardBg: 'bg-gradient-to-b from-[#b7c4ec]/55 via-[#ffffff] to-[#eef2f7] dark:from-[#1e3475]/65 dark:via-[#1c2541] dark:to-[#0b132b]',
    topBar: 'from-[#0b132b] via-[#3154bd] to-[#6f89da] dark:from-[#3154bd] dark:via-[#6f89da] dark:to-[#b7c4ec]',
    headerBg: 'border-[#8a9bcd]/50 bg-[#b7c4ec]/30 dark:border-[#35467b] dark:bg-[#091024]/55',
    iconBox: 'bg-[#0b132b] text-[#b7c4ec] border-[#1e3475] dark:bg-[#3154bd] dark:text-[#ffffff] dark:border-[#6f89da]',
    badge: 'border-[#1e3475]/40 bg-[#0b132b] text-[#ffffff] dark:border-[#6f89da]/60 dark:bg-[#1e3475] dark:text-[#b7c4ec]',
    dot: 'bg-[#b7c4ec] dark:bg-[#ffffff]',
    pillCheck: 'text-[#1e3475] dark:text-[#b7c4ec]',
    pillBorder: 'border-[#8a9bcd]/70 bg-[#b7c4ec]/30 text-[#0b132b] dark:border-[#35467b] dark:bg-[#070c1b]/70 dark:text-[#b7c4ec]',
    footerLink: 'text-[#0b132b] dark:text-[#b7c4ec]',
  },
  sky: {
    cardBorder: 'border-[#517197]/60 hover:border-[#3a506b] dark:border-[#3a506b] dark:hover:border-[#7894b6]',
    cardBg: 'bg-gradient-to-b from-[#d2dbe7]/75 via-[#ffffff] to-[#f4f6fa] dark:from-[#2e3f55] dark:via-[#1c2541] dark:to-[#0b1015]',
    topBar: 'from-[#222f40] via-[#3a506b] to-[#7894b6] dark:from-[#3a506b] dark:via-[#517197] dark:to-[#a5b8ce]',
    headerBg: 'border-[#a5b8ce] bg-[#d2dbe7]/50 dark:border-[#3a506b]/70 dark:bg-[#17202a]/70',
    iconBox: 'bg-[#3a506b] text-[#ffffff] border-[#2e3f55] dark:bg-[#3a506b] dark:text-[#d2dbe7] dark:border-[#517197]',
    badge: 'border-[#517197] bg-[#d2dbe7] text-[#17202a] dark:border-[#517197] dark:bg-[#222f40] dark:text-[#d2dbe7]',
    dot: 'bg-[#3a506b] dark:bg-[#a5b8ce]',
    pillCheck: 'text-[#3a506b] dark:text-[#a5b8ce]',
    pillBorder: 'border-[#a5b8ce] bg-[#d2dbe7]/45 text-[#17202a] dark:border-[#2e3f55] dark:bg-[#0b1015]/70 dark:text-[#a5b8ce]',
    footerLink: 'text-[#222f40] dark:text-[#d2dbe7]',
  },
  amber: {
    cardBorder: 'border-[#4f68b4]/55 hover:border-[#1c2541] dark:border-[#35467b] dark:hover:border-[#8a9bcd]',
    cardBg: 'bg-gradient-to-b from-[#c4cde6]/70 via-[#ffffff] to-[#f2f4f9] dark:from-[#29355c] dark:via-[#1c2541] dark:to-[#06070d]',
    topBar: 'from-[#111627] via-[#35467b] to-[#8a9bcd] dark:from-[#35467b] dark:via-[#4f68b4] dark:to-[#c4cde6]',
    headerBg: 'border-[#8a9bcd]/60 bg-[#c4cde6]/40 dark:border-[#35467b]/80 dark:bg-[#111627]/75',
    iconBox: 'bg-[#1c2541] text-[#c4cde6] border-[#161d33] dark:bg-[#35467b] dark:text-[#ffffff] dark:border-[#4f68b4]',
    badge: 'border-dashed border-[#35467b] bg-[#c4cde6]/70 text-[#111627] dark:border-[#8a9bcd] dark:bg-[#161d33] dark:text-[#c4cde6]',
    dot: 'bg-[#1c2541] dark:bg-[#c4cde6]',
    pillCheck: 'text-[#35467b] dark:text-[#8a9bcd]',
    pillBorder: 'border-[#8a9bcd]/70 bg-[#c4cde6]/35 text-[#111627] dark:border-[#35467b] dark:bg-[#0b0f1a]/75 dark:text-[#c4cde6]',
    footerLink: 'text-[#1c2541] dark:text-[#c4cde6]',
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
      className={`bc-deck-card group relative flex h-full flex-col overflow-hidden rounded-[20px] border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#517197] ${theme.cardBorder} ${theme.cardBg} ${
        featured
          ? 'shadow-[0_20px_44px_-18px_rgba(11,19,43,0.45)] dark:shadow-[inset_0_1px_0_rgba(183,196,236,0.2),0_24px_52px_-20px_rgba(2,4,9,0.95)]'
          : 'shadow-[0_14px_30px_-16px_rgba(11,19,43,0.28)] dark:shadow-[inset_0_1px_0_rgba(165,184,206,0.14),0_20px_40px_-20px_rgba(2,4,9,0.88)]'
      } ${className}`}
    >
      <div aria-hidden="true" className={`h-[3px] w-full bg-gradient-to-r ${theme.topBar}`} />

      <div className={`flex items-center justify-between gap-3 border-b px-5 py-3 ${theme.headerBg}`}>
        <div className="flex items-center gap-2.5">
          <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${theme.iconBox}`}>
            <Icon className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
          </span>
          <span className="font-mono-tabular text-xs font-semibold text-[#0b132b] dark:text-[#e4e4e4]">
            {moduleLabel}
          </span>
        </div>

        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${theme.badge}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${theme.dot}`} aria-hidden="true" />
          {badgeText}
        </span>
      </div>

      <div className="px-5 pt-5">
        <h2 className={`font-display font-semibold leading-snug tracking-[-0.02em] text-[#0b132b] dark:text-[#f0f4ff] ${featured ? 'text-[19px]' : 'text-[17px]'}`}>
          {title}
        </h2>
        {note && <p className="font-serif-note mt-1 text-[13px] text-[#3a506b] dark:text-[#8a9bcd]">{note}</p>}
        <p className="mt-1.5 text-[13px] text-[#1c2541] dark:text-[#c4cde6]">{subtitle}</p>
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

        <div className={`mt-4 flex items-center justify-between border-t border-[#a5b8ce]/70 pt-3 text-xs font-semibold dark:border-[#35467b] ${theme.footerLink}`}>
          <span>{action}</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1" strokeWidth={1.75} aria-hidden="true" />
        </div>
      </div>
    </Link>
  );
}
