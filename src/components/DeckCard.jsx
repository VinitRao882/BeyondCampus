import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';

/**
 * Flat modular hairline card for the 3-card workflow preview grid.
 */
export default function DeckCard({
  to,
  Icon,
  moduleLabel,
  badgeText,
  dotColor = 'bg-[#059669] dark:bg-[#10B981]',
  title,
  note,
  subtitle,
  children,
  pills = [],
  action,
  className = '',
}) {
  return (
    <Link
      to={to}
      className={`group flex h-full flex-col rounded-xl border border-[#E4E4E7] bg-white transition-colors duration-150 hover:border-[#D4D4D8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 dark:border-[#222226] dark:bg-[#141417] dark:hover:border-[#32323A] dark:focus-visible:ring-[#10B981]/40 ${className}`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#E4E4E7] px-5 py-3 dark:border-[#222226]">
        <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#8A8A93]">
          <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span className="font-medium">{moduleLabel}</span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
          <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} aria-hidden="true" />
          {badgeText}
        </span>
      </div>

      <div className="px-5 pt-4">
        <h2 className="text-[16px] font-medium tracking-[-0.015em] text-[#18181B] dark:text-[#F4F4F5]">
          {title}
        </h2>
        {note && (
          <p className="mt-1 text-xs text-[#64748B] dark:text-[#8A8A93]">{note}</p>
        )}
        <p className="mt-1 text-[13px] text-[#64748B] dark:text-[#8A8A93]">
          {subtitle}
        </p>
      </div>

      <div className="px-5 pt-4">{children}</div>

      <div className="mt-auto px-5 pb-4 pt-4">
        <div className="flex flex-wrap gap-1.5">
          {pills.map((pill) => (
            <span
              key={pill}
              className="inline-flex items-center gap-1 rounded border border-[#E4E4E7] bg-[#F6F6F7] px-2 py-0.5 text-[11px] text-[#64748B] dark:border-[#222226] dark:bg-[#1A1A1F] dark:text-[#8A8A93]"
            >
              <Check
                className="h-2.5 w-2.5 text-[#059669] dark:text-[#10B981]"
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
            className="h-3.5 w-3.5 text-[#64748B] transition-transform duration-150 group-hover:translate-x-0.5 dark:text-[#8A8A93]"
            strokeWidth={1.5}
            aria-hidden="true"
          />
        </div>
      </div>
    </Link>
  );
}
