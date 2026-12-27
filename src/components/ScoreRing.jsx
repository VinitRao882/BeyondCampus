/**
 * Accessible circular SVG score meter using tabular numerals.
 */
export default function ScoreRing({
  score = 0,
  max = 100,
  size = 64,
  strokeWidth = 6,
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
      ? 'stroke-sky-600 dark:stroke-sky-400'
      : tone === 'amber'
      ? 'stroke-amber-600 dark:stroke-amber-400'
      : 'stroke-slate-500 dark:stroke-slate-400';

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
          className="stroke-slate-200 dark:stroke-white/10"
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
          className={`${strokeClass} transition-[stroke-dashoffset] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]`}
        />
      </svg>
      <span className="font-mono-tabular absolute text-sm font-medium text-slate-900 dark:text-[#EEF2F6]">
        {clamped}
      </span>
    </div>
  );
}
