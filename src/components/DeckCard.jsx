import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';

/**
 * Modular dossier card for the BeyondCampus hero deck.
 * Composed of 4 hairline-separated bands: header, identity, data module, footer.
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
      className={`bc-deck-card group flex h-full flex-col overflow-hidden rounded-2xl border bg-white text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]/40 ${
        featured
          ? 'border-emerald-800/20 shadow-[0_24px_60px_-20px_rgba(6,78,59,0.24)] hover:border-emerald-700/35 hover:shadow-[0_32px_68px_-20px_rgba(6,78,59,0.32)]'
          : 'border-emerald-950/10 shadow-[0_14px_34px_-18px_rgba(6,78,59,0.16)] hover:border-emerald-700/30 hover:shadow-[0_26px_52px_-18px_rgba(6,78,59,0.26)]'
      } ${className}`}
    >
      {/* Band 1: Module Header */}
      <div
        className={`flex items-center justify-between gap-3 border-b border-emerald-950/[0.07] px-5 py-3.5 ${
          featured ? 'bg-emerald-50/45' : 'bg-[#f8faf9]'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
              featured
                ? 'bg-[#064e3b] text-white'
                : 'border border-emerald-950/[0.08] bg-white text-[#064e3b]'
            }`}
          >
            <Icon className="h-4 w-4" strokeWidth={1.6} />
          </span>
          <span className="text-xs font-medium text-slate-600">
            {moduleLabel}
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${badgeClass}`}
        >
          {badgeDot && (
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#059669]"
              aria-hidden="true"
            />
          )}
          {badgeText}
        </span>
      </div>

      {/* Band 2: Identity & Summary */}
      <div className="px-5 pt-5">
        <h2
          className={`font-semibold leading-snug tracking-[-0.015em] text-[#052e16] ${
            featured ? 'text-[18px]' : 'text-[16px]'
          }`}
        >
          {title}
        </h2>
        {note && (
          <p className="mt-1 text-xs font-medium text-slate-500">{note}</p>
        )}
        <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>
      </div>

      {/* Band 3: Modular Data Slot */}
      <div className="px-5 pt-4">{children}</div>

      {/* Band 4: Skill Pills + Action Footer */}
      <div className="mt-auto px-5 pb-5 pt-4">
        <div className="flex flex-wrap gap-1.5">
          {pills.map((pill) => (
            <span
              key={pill}
              className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-[#f0fdf4] px-2.5 py-0.5 text-[11px] font-medium text-[#065f46]"
            >
              <Check
                className="h-3 w-3 shrink-0"
                strokeWidth={2}
                aria-hidden="true"
              />
              <span>{pill}</span>
            </span>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-emerald-950/[0.07] pt-3 text-xs font-semibold text-[#064e3b]">
          <span>{action}</span>
          <ArrowRight
            className="h-3.5 w-3.5 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1"
            strokeWidth={1.75}
          />
        </div>
      </div>
    </Link>
  );
}
