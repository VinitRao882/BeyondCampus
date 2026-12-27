/**
 * Smooth thin bezier curve chart directly inspired by the bottom-right reference panel.
 * Displays calm evaluation trajectories across stages with muted hairlines and semantic accents.
 */
export default function CurveChart({
  series,
  labels = ['Brief', 'Code', 'Tests', 'Viva', 'Final'],
  baselineY = 128,
  height = 176,
}) {
  const defaultSeries = series || [
    {
      id: 'BC-101',
      values: [0, 32, 74, 86, 92],
      colorClass: 'stroke-[#059669] dark:stroke-[#10B981]',
      dotClass: 'bg-[#059669] dark:bg-[#10B981]',
    },
    {
      id: 'BC-103',
      values: [0, 24, 48, 56, 61],
      colorClass: 'stroke-[#0284C7] dark:stroke-[#38BDF8]',
      dotClass: 'bg-[#0284C7] dark:bg-[#38BDF8]',
    },
    {
      id: 'Cutoff 75',
      values: [75, 75, 75, 75, 75],
      colorClass: 'stroke-[#D97706]/60 dark:stroke-[#F59E0B]/55',
      dotClass: 'bg-[#D97706] dark:bg-[#F59E0B]',
      dashed: true,
    },
    {
      id: 'BC-102',
      values: [0, 18, 34, 39, 44],
      colorClass: 'stroke-[#E11D48] dark:stroke-[#F43F5E]',
      dotClass: 'bg-[#E11D48] dark:bg-[#F43F5E]',
    },
  ];

  const w = 520;
  const padX = 28;
  const padTop = 18;
  const usableW = w - padX * 2;
  const usableH = baselineY - padTop;

  const toPoints = (values) =>
    values.map((v, i) => ({
      x: padX + (usableW * i) / Math.max(1, values.length - 1),
      y: baselineY - (Math.max(0, Math.min(100, v)) / 100) * usableH,
    }));

  const buildSmoothPath = (pts) => {
    if (pts.length < 2) return '';
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i += 1) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
    return d;
  };

  return (
    <div className="w-full">
      <div className="mb-3 flex flex-wrap items-center gap-4 text-[11px] text-[#64748B] dark:text-[#8A8A93]">
        {defaultSeries.map((s) => (
          <span key={s.id} className="inline-flex items-center gap-1.5">
            <span className={`h-1.5 w-1.5 rounded-full ${s.dotClass}`} aria-hidden="true" />
            <span className="font-mono-tabular">{s.id}</span>
          </span>
        ))}
      </div>

      <svg
        viewBox={`0 0 ${w} ${height}`}
        className="w-full overflow-visible"
        role="img"
        aria-label="Blind candidate rubric progression curves"
      >
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = baselineY - (tick / 100) * usableH;
          return (
            <g key={tick}>
              <line
                x1={padX}
                y1={y}
                x2={w - padX}
                y2={y}
                className="stroke-[#E4E4E7] dark:stroke-[#222226]"
                strokeWidth="1"
              />
              <text
                x={0}
                y={y + 3}
                className="font-mono-tabular fill-[#64748B] text-[9px] font-medium dark:fill-[#8A8A93]"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {defaultSeries.map((s) => {
          const pts = toPoints(s.values);
          const d = buildSmoothPath(pts);
          return (
            <g key={s.id}>
              <path
                d={d}
                fill="none"
                strokeWidth={s.dashed ? 1 : 1.75}
                strokeDasharray={s.dashed ? '3 4' : undefined}
                strokeLinecap="round"
                className={s.colorClass}
              />
              {!s.dashed && pts.length > 0 && (
                <circle
                  cx={pts[pts.length - 1].x}
                  cy={pts[pts.length - 1].y}
                  r="3"
                  className={s.dotClass.replace('bg-', 'fill-')}
                />
              )}
            </g>
          );
        })}

        {labels.map((lbl, i) => {
          const x = padX + (usableW * i) / Math.max(1, labels.length - 1);
          return (
            <text
              key={lbl}
              x={x}
              y={baselineY + 22}
              textAnchor="middle"
              className="fill-[#64748B] text-[10px] dark:fill-[#8A8A93]"
            >
              {lbl}
            </text>
          );
        })}
      </svg>
    </div>
  );
}
