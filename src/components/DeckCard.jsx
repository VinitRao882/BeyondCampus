import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';

/**
 * Modular dossier card for the BeyondCampus hero deck.
 * Clean 4-band structure with strict hairline dividers and light/dark parity.
 */
export default function DeckCard({
  to,
  Icon,
  moduleLabel,
  badgeText,
  badgeClass,
  badgeDot = false,
  title,
  note,
  subtitle,
  children,
  pills = [],
  action,
  featured = false,
  className = '',
}) {
  return (
    <Link
      to={to}
      className={`bc-deck-card group flex h-full flex-col overflow-hidden rounded-2xl border bg-white text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B]/40 dark:focus-visible:ring-emerald-400/50 ${
        featured
          ? 'border-slate-900/[0.12] shadow-[0_12px_36px_-12px_rgba(15,23,42,0.14)] hover:border-[#064E3B]/35 dark:border-emerald-500/30 dark:bg-[#111926] dark:shadow-[0_18px_40px_-20px_rgba(0,0,0,0.65)] dark:hover:border-emerald-400/50'
          : 'border-slate-900/[0.08] shadow-[0_8px_24px_-12px_rgba(15,23,42,0.09)] hover:border-slate-900/20 dark:border-white/[0.09] dark:bg-[#111926] dark:shadow-[0_14px_30px_-20px_rgba(0,0,0,0.55)] dark:hover:border-white/20'
      } ${className}`}
    >
      {/* Band 1: Module Header */}
      <div
        className={`flex items-center justify-between gap-3 border-b border-slate-900/[0.06] px-5 py-3.5 dark:border-white/[0.07] ${
          featured
            ? 'bg-emerald-50/50 dark:bg-emerald-500/[0.06]'
            : 'bg-slate-50/80 dark:bg-[#0E1520]'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
              featured
                ? 'bg-[#064E3B] text-white dark:bg-[#10B981] dark:text-[#042F2E]'
                : 'border border-slate-900/[0.08] bg-white text-slate-600 dark:border-white/[0.1] dark:bg-[#192334] dark:text-[#A3B1C2]'
            }`}
          >
            <Icon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <span className="text-xs font-medium text-slate-600 dark:text-[#A3B1C2]">
            {moduleLabel}
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${badgeClass}`}
        >
          {badgeDot && (
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#059669] dark:bg-[#34D399]"
              aria-hidden="true"
            />
          )}
          {badgeText}
        </span>
      </div>

      {/* Band 2: Identity & Summary */}
      <div className="px-5 pt-5">
        <h2
          className={`font-medium leading-snug tracking-[-0.015em] text-slate-900 dark:text-[#EEF2F6] ${
            featured ? 'text-[18px]' : 'text-[16px]'
          }`}
        >
          {title}
        </h2>
        {note && (
          <p className="mt-1 text-xs text-slate-500 dark:text-[#8896AA]">
            {note}
          </p>
        )}
        <p className="mt-1.5 text-sm text-slate-600 dark:text-[#A3B1C2]">
          {subtitle}
        </p>
      </div>

      {/* Band 3: Modular Data Slot */}
      <div className="px-5 pt-4">{children}</div>

      {/* Band 4: Skill Tags + Action Footer */}
      <div className="mt-auto px-5 pb-5 pt-4">
        <div className="flex flex-wrap gap-1.5">
          {pills.map((pill) => (
            <span
              key={pill}
              className="inline-flex items-center gap-1 rounded-md border border-slate-900/[0.08] bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:border-white/[0.08] dark:bg-[#192334] dark:text-[#A3B1C2]"
            >
              <Check
                className="h-3 w-3 shrink-0 text-[#059669] dark:text-[#34D399]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{pill}</span>
            </span>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-slate-900/[0.07] pt-3 text-xs font-medium text-[#064E3B] dark:border-white/[0.07] dark:text-emerald-300">
          <span>{action}</span>
          <ArrowRight
            className="h-3.5 w-3.5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1"
            strokeWidth={1.5}
            aria-hidden="true"
          />
        </div>
      </div>
    </Link>
  );
}
