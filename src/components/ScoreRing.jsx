/**
 * Minimal hairline circular score meter with tabular numerals.
 */
export default function ScoreRing({
  score = 0,
  max = 100,
  size = 56,
  strokeWidth = 4,
  tone = 'emerald',
  label,
}) {
  const clamped = Math.max(0, Math.min(score, max));
  const ratio = max > 0 ? clamped / max : 0;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);

  const strokeClass =
    tone === 'emerald'
      ? 'stroke-[#059669] dark:stroke-[#10B981]'
      : tone === 'sky'
      ? 'stroke-[#0284C7] dark:stroke-[#38BDF8]'
      : tone === 'amber'
      ? 'stroke-[#D97706] dark:stroke-[#F59E0B]'
      : 'stroke-[#E11D48] dark:stroke-[#F43F5E]';

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={label || `${score} out of ${max}`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-[#E4E4E7] dark:stroke-[#222226]"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className={`${strokeClass} transition-[stroke-dashoffset] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]`}
        />
      </svg>
      <span className="font-mono-tabular absolute text-[13px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
        {clamped}
      </span>
    </div>
  );
}
