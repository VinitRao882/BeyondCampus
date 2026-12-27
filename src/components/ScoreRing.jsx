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
      ? 'stroke-[#000000] dark:stroke-[#e4e4e4]'
      : tone === 'sky'
      ? 'stroke-[#464646] dark:stroke-[#a7a7a7]'
      : tone === 'amber'
      ? 'stroke-[#575757] dark:stroke-[#8f8f8f]'
      : 'stroke-[#7a7a7a] dark:stroke-[#575757]';

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={label || `${score} out of ${max}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-[#c3c3c3] dark:stroke-[#232323]"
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
      <span className="font-mono-tabular absolute text-[13px] font-semibold text-[#000000] dark:text-[#e4e4e4]">
        {clamped}
      </span>
    </div>
  );
}
