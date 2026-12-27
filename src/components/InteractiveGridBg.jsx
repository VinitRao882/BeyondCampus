import { useEffect, useRef } from 'react';
import {
  Code2,
  Terminal,
  ShieldCheck,
  Lock,
  EyeOff,
  Database,
  Mic,
  Activity,
} from 'lucide-react';

const FLOATING_ICONS = [
  { Icon: Code2, pos: 'left-[7%] top-[23%]', size: 'h-14 w-14', iconSize: 'h-7 w-7', depth: 20, anim: 'bc-float-a', delay: '0s' },
  { Icon: Terminal, pos: 'right-[7%] top-[24%]', size: 'h-14 w-14', iconSize: 'h-7 w-7', depth: -18, anim: 'bc-float-b', delay: '0.8s' },
  { Icon: ShieldCheck, pos: 'left-[13%] top-[36%]', size: 'h-12 w-12', iconSize: 'h-6 w-6', depth: 14, anim: 'bc-float-c', delay: '0.4s' },
  { Icon: Lock, pos: 'right-[12%] top-[37%]', size: 'h-12 w-12', iconSize: 'h-6 w-6', depth: -14, anim: 'bc-float-a', delay: '1.2s' },
  { Icon: EyeOff, pos: 'left-[3.5%] top-[61%]', size: 'h-14 w-14', iconSize: 'h-7 w-7', depth: 24, anim: 'bc-float-b', delay: '1.5s' },
  { Icon: Activity, pos: 'right-[3.5%] top-[62%]', size: 'h-14 w-14', iconSize: 'h-7 w-7', depth: -22, anim: 'bc-float-c', delay: '0.6s' },
  { Icon: Database, pos: 'left-[9%] bottom-[10%]', size: 'h-12 w-12', iconSize: 'h-6 w-6', depth: 16, anim: 'bc-float-a', delay: '1.9s' },
  { Icon: Mic, pos: 'right-[10%] bottom-[22%]', size: 'h-12 w-12', iconSize: 'h-6 w-6', depth: -16, anim: 'bc-float-b', delay: '2.1s' },
];

const WAVE_HEIGHTS = [16, 36, 58, 30, 74, 48, 26, 64, 42, 22, 52, 28];

export default function InteractiveGridBg({ containerRef }) {
  const activeGridRef = useRef(null);
  const iconWrapRefs = useRef([]);

  useEffect(() => {
    const container = containerRef?.current;
    const activeGrid = activeGridRef.current;
    if (!container || !activeGrid) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reducedMotion) return;

    let rafId = null;
    const target = { nx: 0, ny: 0, active: 0 };
    const current = { nx: 0, ny: 0, active: 0 };

    const tick = () => {
      current.nx += (target.nx - current.nx) * 0.1;
      current.ny += (target.ny - current.ny) * 0.1;
      current.active += (target.active - current.active) * 0.1;

      iconWrapRefs.current.forEach((el, idx) => {
        if (!el) return;
        const depth = FLOATING_ICONS[idx].depth;
        el.style.transform = `translate3d(${(current.nx * depth * current.active).toFixed(1)}px, ${(current.ny * depth * 0.75 * current.active).toFixed(1)}px, 0)`;
      });
      rafId = window.requestAnimationFrame(tick);
    };

    const handleMove = (e) => {
      if (e.pointerType === 'touch') return;
      const rect = container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      activeGrid.style.setProperty('--mx', `${x.toFixed(0)}px`);
      activeGrid.style.setProperty('--my', `${y.toFixed(0)}px`);
      activeGrid.style.opacity = '1';
      target.nx = rect.width ? (x / rect.width - 0.5) * 2 : 0;
      target.ny = rect.height ? (y / rect.height - 0.5) * 2 : 0;
      target.active = 1;
    };

    const handleLeave = () => {
      activeGrid.style.opacity = '0';
      target.active = 0;
    };

    rafId = window.requestAnimationFrame(tick);
    container.addEventListener('pointermove', handleMove, { passive: true });
    container.addEventListener('pointerleave', handleLeave);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      container.removeEventListener('pointermove', handleMove);
      container.removeEventListener('pointerleave', handleLeave);
    };
  }, [containerRef]);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      <div className="bc-bg-grid absolute inset-0" />
      <div ref={activeGridRef} className="bc-bg-grid-active absolute inset-0 transition-opacity duration-300" />

      <svg className="absolute left-1/2 top-[54%] hidden h-[760px] w-[760px] -translate-x-1/2 -translate-y-1/2 md:block" viewBox="0 0 760 760" fill="none">
        <g className="bc-orbit-slow">
          <circle cx="380" cy="380" r="340" className="stroke-[#575757]/25 dark:stroke-[#343434]" strokeWidth="1" strokeDasharray="6 12" />
          <circle cx="380" cy="40" r="4" className="fill-[#343434] dark:fill-[#7a7a7a]" />
          <circle cx="380" cy="720" r="3" className="fill-[#575757] dark:fill-[#575757]" />
        </g>
        <g className="bc-orbit-rev">
          <circle cx="380" cy="380" r="268" className="stroke-[#464646]/25 dark:stroke-[#464646]" strokeWidth="1" strokeDasharray="2 10" />
          <circle cx="648" cy="380" r="3.5" className="fill-[#575757] dark:fill-[#a7a7a7]" />
        </g>
        <circle cx="380" cy="380" r="205" className="bc-ring-expand stroke-[#464646]/30 dark:stroke-[#575757]" strokeWidth="1.25" />
        <circle cx="380" cy="380" r="205" style={{ animationDelay: '3s' }} className="bc-ring-expand stroke-[#7a7a7a]/25 dark:stroke-[#343434]" strokeWidth="1" />
      </svg>

      <svg className="bc-orbit-slow absolute -right-24 top-[6%] hidden h-80 w-80 lg:block" viewBox="0 0 320 320" fill="none">
        <circle cx="160" cy="160" r="136" className="stroke-[#696969]/25 dark:stroke-[#343434]" strokeWidth="1" strokeDasharray="4 10" />
        <polygon points="160,36 267,98 267,222 160,284 53,222 53,98" className="stroke-[#464646]/30 dark:stroke-[#464646]" strokeWidth="1.25" />
        <polygon points="160,72 236,116 236,204 160,248 84,204 84,116" className="stroke-[#7a7a7a]/25 dark:stroke-[#343434]" strokeWidth="1" strokeDasharray="4 6" />
      </svg>

      <svg className="bc-orbit-rev absolute -left-20 top-[8%] hidden h-72 w-72 lg:block" viewBox="0 0 280 280" fill="none">
        <circle cx="140" cy="140" r="118" className="stroke-[#696969]/25 dark:stroke-[#343434]" strokeWidth="1" strokeDasharray="3 9" />
        <rect x="74" y="74" width="132" height="132" rx="20" transform="rotate(45 140 140)" className="stroke-[#464646]/25 dark:stroke-[#464646]" strokeWidth="1" />
      </svg>

      <svg className="absolute left-[2%] top-[44%] hidden h-24 w-44 lg:block" viewBox="0 0 176 96" fill="none">
        {WAVE_HEIGHTS.map((h, i) => (
          <rect
            key={i}
            x={10 + i * 14}
            y={(96 - h) / 2}
            width="5"
            height={h}
            rx="2.5"
            style={{ animationDelay: `${(i % 6) * 0.28}s` }}
            className="bc-wave-idle fill-[#464646]/25 dark:fill-[#464646]"
          />
        ))}
      </svg>

      <svg className="bc-float-c absolute right-[2%] bottom-[8%] hidden h-32 w-40 lg:block" viewBox="0 0 160 128" fill="none">
        <path d="M46 26L18 64L46 102" className="stroke-[#464646]/30 dark:stroke-[#464646]" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M114 26L142 64L114 102" className="stroke-[#464646]/30 dark:stroke-[#464646]" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="92" y1="22" x2="68" y2="106" className="stroke-[#696969]/30 dark:stroke-[#343434]" strokeWidth="2" strokeLinecap="round" />
      </svg>

      {FLOATING_ICONS.map(({ Icon, pos, size, iconSize, anim, delay }, idx) => (
        <div key={pos} ref={(el) => { iconWrapRefs.current[idx] = el; }} className={`absolute hidden lg:block ${pos}`}>
          <div style={{ animationDelay: delay }} className={`${anim} lg-card flex ${size} items-center justify-center rounded-full`}>
            <Icon className={`${iconSize} text-[#343434] dark:text-[#a7a7a7]`} strokeWidth={1.5} />
          </div>
        </div>
      ))}
    </div>
  );
}
