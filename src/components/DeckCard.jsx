import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';

const ACCENT_THEMES = {
  emerald: {
    cardBorder: 'border-[#343434] hover:border-[#000000] dark:border-[#575757] dark:hover:border-[#e4e4e4]',
    cardBg: 'bg-gradient-to-b from-[#d6d6d6] via-[#ffffff] to-[#ffffff] dark:from-[#343434] dark:via-[#111111] dark:to-[#0b0b0b]',
    topBar: 'from-[#000000] via-[#464646] to-[#000000] dark:from-[#e4e4e4] dark:via-[#999999] dark:to-[#575757]',
    headerBg: 'border-[#a7a7a7] bg-[#dadada]/60 dark:border-[#464646] dark:bg-[#232323]/60',
    iconBox: 'bg-[#000000] text-[#e4e4e4] border-[#000000] dark:bg-[#e4e4e4] dark:text-[#000000] dark:border-[#e4e4e4]',
    badge: 'border-[#000000] bg-[#000000] text-[#e4e4e4] dark:border-[#e4e4e4] dark:bg-[#e4e4e4] dark:text-[#000000]',
    dot: 'bg-[#e4e4e4] dark:bg-[#000000]',
    pillCheck: 'text-[#000000] dark:text-[#e4e4e4]',
    pillBorder: 'border-[#9a9a9a] bg-[#e1e1e1] text-[#111111] dark:border-[#464646] dark:bg-[#1d1d1d] dark:text-[#d0d0d0]',
    footerLink: 'text-[#000000] dark:text-[#e4e4e4]',
  },
  sky: {
    cardBorder: 'border-[#7a7a7a] hover:border-[#232323] dark:border-[#343434] dark:hover:border-[#7a7a7a]',
    cardBg: 'bg-gradient-to-b from-[#e1e1e1] via-[#ffffff] to-[#ffffff] dark:from-[#232323] dark:via-[#111111] dark:to-[#0b0b0b]',
    topBar: 'from-[#575757] via-[#7a7a7a] to-[#343434] dark:from-[#7a7a7a] dark:via-[#464646] dark:to-[#232323]',
    headerBg: 'border-[#bcbcbc] bg-[#e4e4e4]/70 dark:border-[#292929] dark:bg-[#151515]/80',
    iconBox: 'bg-[#343434] text-[#e4e4e4] border-[#343434] dark:bg-[#343434] dark:text-[#e4e4e4] dark:border-[#575757]',
    badge: 'border-[#696969] bg-[#d6d6d6] text-[#111111] dark:border-[#575757] dark:bg-[#232323] dark:text-[#d6d6d6]',
    dot: 'bg-[#343434] dark:bg-[#a7a7a7]',
    pillCheck: 'text-[#343434] dark:text-[#a7a7a7]',
    pillBorder: 'border-[#bcbcbc] bg-[#e4e4e4]/70 text-[#232323] dark:border-[#343434] dark:bg-[#181818] dark:text-[#a7a7a7]',
    footerLink: 'text-[#232323] dark:text-[#d3d3d3]',
  },
  amber: {
    cardBorder: 'border-[#696969] hover:border-[#111111] dark:border-[#464646] dark:hover:border-[#8f8f8f]',
    cardBg: 'bg-gradient-to-b from-[#dadada] via-[#ffffff] to-[#ffffff] dark:from-[#292929] dark:via-[#111111] dark:to-[#0b0b0b]',
    topBar: 'from-[#343434] via-[#696969] to-[#464646] dark:from-[#9a9a9a] dark:via-[#575757] dark:to-[#343434]',
    headerBg: 'border-[#b5b5b5] bg-[#dadada]/60 dark:border-[#343434] dark:bg-[#1c1c1c]/80',
    iconBox: 'bg-[#232323] text-[#e4e4e4] border-[#232323] dark:bg-[#464646] dark:text-[#e4e4e4] dark:border-[#6a6a6a]',
    badge: 'border-dashed border-[#464646] bg-[#e1e1e1] text-[#111111] dark:border-[#7a7a7a] dark:bg-[#181818] dark:text-[#d6d6d6]',
    dot: 'bg-[#464646] dark:bg-[#bcbcbc]',
    pillCheck: 'text-[#464646] dark:text-[#b5b5b5]',
    pillBorder: 'border-[#b5b5b5] bg-[#e4e4e4]/70 text-[#232323] dark:border-[#343434] dark:bg-[#181818] dark:text-[#b5b5b5]',
    footerLink: 'text-[#232323] dark:text-[#d6d6d6]',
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
      className={`bc-deck-card group relative flex h-full flex-col overflow-hidden rounded-[20px] border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#575757] ${theme.cardBorder} ${theme.cardBg} ${
        featured
          ? 'shadow-[0_18px_40px_-18px_rgba(0,0,0,0.28)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_22px_48px_-20px_rgba(0,0,0,0.95)]'
          : 'shadow-[0_12px_28px_-16px_rgba(0,0,0,0.18)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_18px_38px_-20px_rgba(0,0,0,0.85)]'
      } ${className}`}
    >
      <div aria-hidden="true" className={`h-[3px] w-full bg-gradient-to-r ${theme.topBar}`} />

      <div className={`flex items-center justify-between gap-3 border-b px-5 py-3 ${theme.headerBg}`}>
        <div className="flex items-center gap-2.5">
          <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${theme.iconBox}`}>
            <Icon className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
          </span>
          <span className="font-mono-tabular text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">
            {moduleLabel}
          </span>
        </div>

        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${theme.badge}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${theme.dot}`} aria-hidden="true" />
          {badgeText}
        </span>
      </div>

      <div className="px-5 pt-5">
        <h2 className={`font-display font-semibold leading-snug tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4] ${featured ? 'text-[19px]' : 'text-[17px]'}`}>
          {title}
        </h2>
        {note && <p className="font-serif-note mt-1 text-[13px] text-[#575757] dark:text-[#8f8f8f]">{note}</p>}
        <p className="mt-1.5 text-[13px] text-[#343434] dark:text-[#a7a7a7]">{subtitle}</p>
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

        <div className={`mt-4 flex items-center justify-between border-t border-[#bcbcbc]/70 pt-3 text-xs font-semibold dark:border-[#232323] ${theme.footerLink}`}>
          <span>{action}</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1" strokeWidth={1.75} aria-hidden="true" />
        </div>
      </div>
    </Link>
  );
}
