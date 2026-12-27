import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';

/**
 * Modular dossier card for the fanned Landing hero deck.
 * Uses the matte charcoal/light hairline token palette with restrained elevation.
 */
export default function DeckCard({
  to,
  Icon,
  moduleLabel,
  badgeText,
  dotColor = 'bg-[#059669] dark:bg-[#10B981]',
  badgeClass,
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
      className={`bc-deck-card group flex h-full flex-col overflow-hidden rounded-2xl border bg-white text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 dark:bg-[#141417] dark:focus-visible:ring-[#10B981]/40 ${
        featured
          ? 'border-[#D4D4D8] shadow-[0_14px_34px_-16px_rgba(24,24,27,0.16)] hover:border-[#059669]/40 dark:border-[#32323A] dark:shadow-[0_18px_40px_-20px_rgba(0,0,0,0.75)] dark:hover:border-[#10B981]/45'
          : 'border-[#E4E4E7] shadow-[0_8px_24px_-14px_rgba(24,24,27,0.1)] hover:border-[#D4D4D8] dark:border-[#222226] dark:shadow-[0_14px_30px_-20px_rgba(0,0,0,0.6)] dark:hover:border-[#32323A]'
      } ${className}`}
    >
      {/* Band 1: Module Header */}
      <div
        className={`flex items-center justify-between gap-3 border-b border-[#E4E4E7] px-5 py-3 dark:border-[#222226] ${
          featured
            ? 'bg-[#059669]/[0.05] dark:bg-[#10B981]/[0.06]'
            : 'bg-[#F6F6F7] dark:bg-[#111113]'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
              featured
                ? 'border-[#059669]/25 bg-[#059669] text-white dark:border-[#10B981]/30 dark:bg-[#10B981] dark:text-[#0A0A0B]'
                : 'border-[#E4E4E7] bg-white text-[#64748B] dark:border-[#26262C] dark:bg-[#1A1A1F] dark:text-[#8A8A93]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
          </span>
          <span className="text-xs font-medium text-[#64748B] dark:text-[#8A8A93]">
            {moduleLabel}
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${
            badgeClass ||
            'border-[#E4E4E7] bg-white text-[#18181B] dark:border-[#26262C] dark:bg-[#1A1A1F] dark:text-[#F4F4F5]'
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} aria-hidden="true" />
          {badgeText}
        </span>
      </div>

      {/* Band 2: Identity & Summary */}
      <div className="px-5 pt-5">
        <h2
          className={`font-medium leading-snug tracking-[-0.015em] text-[#18181B] dark:text-[#F4F4F5] ${
            featured ? 'text-[18px]' : 'text-[16px]'
          }`}
        >
          {title}
        </h2>
        {note && (
          <p className="mt-1 text-xs text-[#64748B] dark:text-[#8A8A93]">{note}</p>
        )}
        <p className="mt-1.5 text-[13px] text-[#64748B] dark:text-[#8A8A93]">
          {subtitle}
        </p>
      </div>

      {/* Band 3: Modular Data Slot */}
      <div className="px-5 pt-4">{children}</div>

      {/* Band 4: Tags + Action Footer */}
      <div className="mt-auto px-5 pb-5 pt-4">
        <div className="flex flex-wrap gap-1.5">
          {pills.map((pill) => (
            <span
              key={pill}
              className="inline-flex items-center gap-1 rounded border border-[#E4E4E7] bg-[#F6F6F7] px-2 py-0.5 text-[11px] text-[#64748B] dark:border-[#222226] dark:bg-[#1A1A1F] dark:text-[#8A8A93]"
            >
              <Check
                className="h-2.5 w-2.5 shrink-0 text-[#059669] dark:text-[#10B981]"
                strokeWidth={2}
                aria-hidden="true"
              />
              <span>{pill}</span>
            </span>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[#E4E4E7] pt-3 text-xs font-medium text-[#18181B] dark:border-[#222226] dark:text-[#F4F4F5]">
          <span>{action}</span>
          <ArrowRight
            className="h-3.5 w-3.5 text-[#64748B] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1 dark:text-[#8A8A93]"
            strokeWidth={1.5}
            aria-hidden="true"
          />
        </div>
      </div>
    </Link>
  );
}
