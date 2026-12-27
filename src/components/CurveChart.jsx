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
      colorClass: 'stroke-[#000000] dark:stroke-[#e4e4e4]',
      dotClass: 'bg-[#000000] dark:bg-[#e4e4e4]',
      fillClass: 'fill-[#000000] dark:fill-[#e4e4e4]',
    },
    {
      id: 'BC-103',
      values: [0, 24, 48, 56, 61],
      colorClass: 'stroke-[#575757] dark:stroke-[#9a9a9a]',
      dotClass: 'bg-[#575757] dark:bg-[#9a9a9a]',
      fillClass: 'fill-[#575757] dark:fill-[#9a9a9a]',
    },
    {
      id: 'Cutoff 75',
      values: [75, 75, 75, 75, 75],
      colorClass: 'stroke-[#7a7a7a] dark:stroke-[#575757]',
      dotClass: 'bg-[#7a7a7a] dark:bg-[#575757]',
      fillClass: 'fill-[#7a7a7a] dark:fill-[#575757]',
      dashed: true,
    },
    {
      id: 'BC-102',
      values: [0, 18, 34, 39, 44],
      colorClass: 'stroke-[#8f8f8f] dark:stroke-[#464646]',
      dotClass: 'bg-[#8f8f8f] dark:bg-[#464646]',
      fillClass: 'fill-[#8f8f8f] dark:fill-[#464646]',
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
      <div className="mb-3 flex flex-wrap items-center gap-4 text-[11px] text-[#575757] dark:text-[#8f8f8f]">
        {defaultSeries.map((s) => (
          <span key={s.id} className="inline-flex items-center gap-1.5">
            <span className={`h-1.5 w-1.5 rounded-full ${s.dotClass}`} aria-hidden="true" />
            <span className="font-mono-tabular">{s.id}</span>
          </span>
        ))}
      </div>

      <svg viewBox={`0 0 ${w} ${height}`} className="w-full overflow-visible" role="img" aria-label="Blind candidate rubric progression curves">
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = baselineY - (tick / 100) * usableH;
          return (
            <g key={tick}>
              <line x1={padX} y1={y} x2={w - padX} y2={y} className="stroke-[#bcbcbc] dark:stroke-[#232323]" strokeWidth="1" />
              <text x={0} y={y + 3} className="font-mono-tabular fill-[#575757] text-[9px] font-medium dark:fill-[#7a7a7a]">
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
                <circle cx={pts[pts.length - 1].x} cy={pts[pts.length - 1].y} r="3" className={s.fillClass} />
              )}
            </g>
          );
        })}

        {labels.map((lbl, i) => {
          const x = padX + (usableW * i) / Math.max(1, labels.length - 1);
          return (
            <text key={lbl} x={x} y={baselineY + 22} textAnchor="middle" className="fill-[#575757] text-[10px] dark:fill-[#7a7a7a]">
              {lbl}
            </text>
          );
        })}
      </svg>
    </div>
  );
}
