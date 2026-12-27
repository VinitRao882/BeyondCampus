import { useId } from 'react';
import { useI18n } from '../hooks/useI18n';

/**
 * Transparent, theme-matched vector recreation of the BeyondCampus binoculars logo.
 * Light mode: obsidian #09090B + emerald #059669
 * Dark mode: off-white #FAFAFA + emerald #10B981
 */
export function BrandMark({ className = 'h-7 w-auto' }) {
  const uid = useId().replace(/:/g, '');
  const leftClipId = `bc-lens-l-${uid}`;
  const rightClipId = `bc-lens-r-${uid}`;

  return (
    <svg
      viewBox="0 0 112 88"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <clipPath id={leftClipId}>
          <circle cx="32" cy="55" r="19.5" />
        </clipPath>
        <clipPath id={rightClipId}>
          <circle cx="80" cy="55" r="19.5" />
        </clipPath>
      </defs>

      {/* Upper angled binocular barrels + center bridge */}
      <path
        d="M10 42L18.5 18C22 9 36 8 44 15L50 28.5C53 27 59 27 62 28.5L68 15C76 8 90 9 93.5 18L102 42L96 60H16L10 42Z"
        className="fill-[#09090B] dark:fill-[#FAFAFA]"
      />

      {/* Crisp lens separation arcs on upper barrels */}
      <path
        d="M19.5 23.5C25 16.5 36.5 15.5 43.5 21.5"
        className="stroke-[#F6F6F7] dark:stroke-[#111113]"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M68.5 21.5C75.5 15.5 87 16.5 92.5 23.5"
        className="stroke-[#F6F6F7] dark:stroke-[#111113]"
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* Left barrel outer ring + interior crowd */}
      <circle
        cx="32"
        cy="55"
        r="26"
        className="fill-[#09090B] dark:fill-[#FAFAFA]"
      />
      <circle
        cx="32"
        cy="55"
        r="19.5"
        className="fill-white dark:fill-[#141417]"
      />
      <g clipPath={`url(#${leftClipId})`}>
        <circle
          cx="20.5"
          cy="51.5"
          r="3.8"
          className="fill-[#64748B] dark:fill-[#71717A]"
        />
        <path
          d="M13 68C13 60.5 28 60.5 28 68V76H13V68Z"
          className="fill-[#64748B] dark:fill-[#71717A]"
        />
        <circle
          cx="43.5"
          cy="51.5"
          r="3.8"
          className="fill-[#64748B] dark:fill-[#71717A]"
        />
        <path
          d="M36 68C36 60.5 51 60.5 51 68V76H36V68Z"
          className="fill-[#64748B] dark:fill-[#71717A]"
        />
        <circle
          cx="32"
          cy="49"
          r="5.6"
          className="fill-[#52525B] stroke-white dark:fill-[#A1A1AA] dark:stroke-[#141417]"
          strokeWidth="1.8"
        />
        <path
          d="M21.5 72C21.5 61 42.5 61 42.5 72V77H21.5V72Z"
          className="fill-[#52525B] stroke-white dark:fill-[#A1A1AA] dark:stroke-[#141417]"
          strokeWidth="1.8"
        />
      </g>

      {/* Right barrel outer ring + emerald highlighted candidate */}
      <circle
        cx="80"
        cy="55"
        r="26"
        className="fill-[#09090B] dark:fill-[#FAFAFA]"
      />
      <circle
        cx="80"
        cy="55"
        r="19.5"
        className="fill-[#ECFDF5] dark:fill-[#0B221A]"
      />
      <g clipPath={`url(#${rightClipId})`}>
        <path
          d="M80 37.5V42.2M69.5 41.2L72.8 44.8M90.5 41.2L87.2 44.8"
          className="stroke-[#059669] dark:stroke-[#10B981]"
          strokeWidth="2.9"
          strokeLinecap="round"
        />
        <circle
          cx="80"
          cy="51"
          r="5.8"
          className="fill-[#059669] dark:fill-[#10B981]"
        />
        <path
          d="M67.5 73C67.5 60.5 92.5 60.5 92.5 73V77H67.5V73Z"
          className="fill-[#059669] dark:fill-[#10B981]"
        />
      </g>
    </svg>
  );
}

/**
 * Full BeyondCampus brand lockup (binoculars mark + optional divider + emerald-themed wordmark + optional tagline).
 */
export default function BrandLogo({
  size = 'md',
  showTagline = false,
  showDivider = false,
  iconOnly = false,
  className = '',
}) {
  const { t } = useI18n();

  const sizes = {
    sm: {
      mark: 'h-6 w-auto',
      divider: 'h-5',
      word: 'text-[16px]',
      tag: 'text-[10px]',
      gap: 'gap-2',
    },
    md: {
      mark: 'h-7 w-auto',
      divider: 'h-6',
      word: 'text-[18px]',
      tag: 'text-[11px]',
      gap: 'gap-2.5',
    },
    lg: {
      mark: 'h-11 w-auto sm:h-12',
      divider: 'h-10 sm:h-11',
      word: 'text-[26px] sm:text-[30px]',
      tag: 'text-[12px] sm:text-[13px]',
      gap: 'gap-3',
    },
  };

  const s = sizes[size] || sizes.md;

  if (iconOnly) {
    return <BrandMark className={`${s.mark} ${className}`} />;
  }

  return (
    <span className={`inline-flex items-center ${s.gap} ${className}`}>
      <BrandMark className={s.mark} />

      {showDivider && (
        <span
          aria-hidden="true"
          className={`${s.divider} w-[1.5px] shrink-0 rounded-full bg-[#09090B]/80 dark:bg-[#FAFAFA]/70`}
        />
      )}

      <span className="flex flex-col leading-none">
        <span
          className={`${s.word} font-display font-bold tracking-[-0.03em] whitespace-nowrap`}
        >
          <span className="text-[#09090B] dark:text-[#FAFAFA]">Beyond</span>
          <span className="text-[#059669] dark:text-[#10B981]">Campus</span>
        </span>
        {showTagline && (
          <span
            className={`${s.tag} mt-1 font-medium tracking-[-0.005em] text-[#3F3F46] dark:text-[#A1A1AA]`}
          >
            {t.tagline}.
          </span>
        )}
      </span>
    </span>
  );
}
