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
  {
    Icon: Code2,
    pos: 'left-[7%] top-[23%]',
    size: 'h-14 w-14',
    iconSize: 'h-7 w-7',
    depth: 20,
    anim: 'bc-float-a',
    delay: '0s',
    accent: 'text-[#059669]/80 dark:text-[#10B981]/80',
  },
  {
    Icon: Terminal,
    pos: 'right-[7%] top-[24%]',
    size: 'h-14 w-14',
    iconSize: 'h-7 w-7',
    depth: -18,
    anim: 'bc-float-b',
    delay: '0.8s',
    accent: 'text-[#0284C7]/80 dark:text-[#38BDF8]/80',
  },
  {
    Icon: ShieldCheck,
    pos: 'left-[13%] top-[36%]',
    size: 'h-12 w-12',
    iconSize: 'h-6 w-6',
    depth: 14,
    anim: 'bc-float-c',
    delay: '0.4s',
    accent: 'text-[#059669]/75 dark:text-[#10B981]/75',
  },
  {
    Icon: Lock,
    pos: 'right-[12%] top-[37%]',
    size: 'h-12 w-12',
    iconSize: 'h-6 w-6',
    depth: -14,
    anim: 'bc-float-a',
    delay: '1.2s',
    accent: 'text-[#D97706]/80 dark:text-[#F59E0B]/80',
  },
  {
    Icon: EyeOff,
    pos: 'left-[3.5%] top-[61%]',
    size: 'h-14 w-14',
    iconSize: 'h-7 w-7',
    depth: 24,
    anim: 'bc-float-b',
    delay: '1.5s',
    accent: 'text-[#64748B]/80 dark:text-[#8A8A93]/80',
  },
  {
    Icon: Activity,
    pos: 'right-[3.5%] top-[62%]',
    size: 'h-14 w-14',
    iconSize: 'h-7 w-7',
    depth: -22,
    anim: 'bc-float-c',
    delay: '0.6s',
    accent: 'text-[#059669]/80 dark:text-[#10B981]/80',
  },
  {
    Icon: Database,
    pos: 'left-[9%] bottom-[10%]',
    size: 'h-12 w-12',
    iconSize: 'h-6 w-6',
    depth: 16,
    anim: 'bc-float-a',
    delay: '1.9s',
    accent: 'text-[#0284C7]/80 dark:text-[#38BDF8]/80',
  },
  {
    Icon: Mic,
    pos: 'right-[10%] bottom-[22%]',
    size: 'h-12 w-12',
    iconSize: 'h-6 w-6',
    depth: -16,
    anim: 'bc-float-b',
    delay: '2.1s',
    accent: 'text-[#059669]/80 dark:text-[#10B981]/80',
  },
];

const WAVE_HEIGHTS = [16, 36, 58, 30, 74, 48, 26, 64, 42, 22, 52, 28];

/**
 * Architectural hairline grid + larger animated SVG graphics + floating parallax domain icons.
 * Matches matte light/dark tokens with restrained semantic strokes and reduced-motion safety.
 */
export default function InteractiveGridBg({ containerRef }) {
  const activeGridRef = useRef(null);
  const iconWrapRefs = useRef([]);

  useEffect(() => {
    const container = containerRef?.current;
    const activeGrid = activeGridRef.current;
    if (!container || !activeGrid) return;

    const reducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    )?.matches;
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
        const sx = (current.nx * depth * current.active).toFixed(1);
        const sy = (current.ny * depth * 0.75 * current.active).toFixed(1);
        el.style.transform = `translate3d(${sx}px, ${sy}px, 0)`;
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
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      {/* Layer 1: Calm Base Architectural Grid */}
      <div className="bc-bg-grid absolute inset-0" />

      {/* Layer 2: Cursor-Reactive Emerald Hairline Lens */}
      <div
        ref={activeGridRef}
        className="bc-bg-grid-active absolute inset-0 transition-opacity duration-300"
      />

      {/* Layer 3: Large Rotating Verification Radar Rings Behind Hero & Deck */}
      <svg
        className="absolute left-1/2 top-[54%] hidden h-[760px] w-[760px] -translate-x-1/2 -translate-y-1/2 md:block"
        viewBox="0 0 760 760"
        fill="none"
      >
        <g className="bc-orbit-slow">
          <circle
            cx="380"
            cy="380"
            r="340"
            className="stroke-[#18181B]/[0.07] dark:stroke-[#F4F4F5]/[0.07]"
            strokeWidth="1"
            strokeDasharray="6 12"
          />
          <circle
            cx="380"
            cy="40"
            r="4"
            className="fill-[#059669]/60 dark:fill-[#10B981]/60"
          />
          <circle
            cx="380"
            cy="720"
            r="3"
            className="fill-[#0284C7]/50 dark:fill-[#38BDF8]/50"
          />
        </g>

        <g className="bc-orbit-rev">
          <circle
            cx="380"
            cy="380"
            r="268"
            className="stroke-[#059669]/[0.12] dark:stroke-[#10B981]/[0.14]"
            strokeWidth="1"
            strokeDasharray="2 10"
          />
          <circle
            cx="648"
            cy="380"
            r="3.5"
            className="fill-[#D97706]/55 dark:fill-[#F59E0B]/55"
          />
        </g>

        <circle
          cx="380"
          cy="380"
          r="205"
          className="bc-ring-expand stroke-[#059669]/25 dark:stroke-[#10B981]/25"
          strokeWidth="1.25"
        />
        <circle
          cx="380"
          cy="380"
          r="205"
          style={{ animationDelay: '3s' }}
          className="bc-ring-expand stroke-[#0284C7]/20 dark:stroke-[#38BDF8]/20"
          strokeWidth="1"
        />
      </svg>

      {/* Layer 4: Large Rotating Cryptographic JWS Seal (upper-right margin) */}
      <svg
        className="bc-orbit-slow absolute -right-24 top-[6%] hidden h-80 w-80 lg:block"
        viewBox="0 0 320 320"
        fill="none"
      >
        <circle
          cx="160"
          cy="160"
          r="136"
          className="stroke-[#18181B]/[0.08] dark:stroke-[#F4F4F5]/[0.08]"
          strokeWidth="1"
          strokeDasharray="4 10"
        />
        <polygon
          points="160,36 267,98 267,222 160,284 53,222 53,98"
          className="stroke-[#059669]/[0.18] dark:stroke-[#10B981]/[0.2]"
          strokeWidth="1.25"
        />
        <polygon
          points="160,72 236,116 236,204 160,248 84,204 84,116"
          className="stroke-[#D97706]/[0.14] dark:stroke-[#F59E0B]/[0.16]"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
      </svg>

      {/* Layer 5: Large Geometric Shield Emblem (upper-left margin) */}
      <svg
        className="bc-orbit-rev absolute -left-20 top-[8%] hidden h-72 w-72 lg:block"
        viewBox="0 0 280 280"
        fill="none"
      >
        <circle
          cx="140"
          cy="140"
          r="118"
          className="stroke-[#0284C7]/[0.12] dark:stroke-[#38BDF8]/[0.14]"
          strokeWidth="1"
          strokeDasharray="3 9"
        />
        <rect
          x="74"
          y="74"
          width="132"
          height="132"
          rx="20"
          transform="rotate(45 140 140)"
          className="stroke-[#18181B]/[0.08] dark:stroke-[#F4F4F5]/[0.09]"
          strokeWidth="1"
        />
      </svg>

      {/* Layer 6: Large Animated Voice Viva Waveform (left mid-margin) */}
      <svg
        className="absolute left-[2%] top-[44%] hidden h-24 w-44 lg:block"
        viewBox="0 0 176 96"
        fill="none"
      >
        {WAVE_HEIGHTS.map((h, i) => {
          const x = 10 + i * 14;
          const y = (96 - h) / 2;
          return (
            <rect
              key={x}
              x={x}
              y={y}
              width="5"
              height={h}
              rx="2.5"
              style={{ animationDelay: `${(i % 6) * 0.28}s` }}
              className="bc-wave-idle fill-[#059669]/[0.18] dark:fill-[#10B981]/[0.2]"
            />
          );
        })}
      </svg>

      {/* Layer 7: Large Code Bracket Schematic (lower-right margin) */}
      <svg
        className="bc-float-c absolute right-[2%] bottom-[8%] hidden h-32 w-40 lg:block"
        viewBox="0 0 160 128"
        fill="none"
      >
        <path
          d="M46 26L18 64L46 102"
          className="stroke-[#0284C7]/[0.22] dark:stroke-[#38BDF8]/[0.24]"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M114 26L142 64L114 102"
          className="stroke-[#059669]/[0.22] dark:stroke-[#10B981]/[0.24]"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line
          x1="92"
          y1="22"
          x2="68"
          y2="106"
          className="stroke-[#18181B]/[0.14] dark:stroke-[#F4F4F5]/[0.14]"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>

      {/* Layer 8: Larger Floating Parallax Domain Icon Tiles */}
      {FLOATING_ICONS.map(({ Icon, pos, size, iconSize, anim, delay, accent }, idx) => (
        <div
          key={pos}
          ref={(el) => {
            iconWrapRefs.current[idx] = el;
          }}
          className={`absolute hidden lg:block ${pos}`}
        >
          <div
            style={{ animationDelay: delay }}
            className={`${anim} flex ${size} items-center justify-center rounded-2xl border border-[#E4E4E7] bg-white/80 backdrop-blur-sm dark:border-[#222226] dark:bg-[#141417]/80`}
          >
            <Icon className={`${iconSize} ${accent}`} strokeWidth={1.5} />
          </div>
        </div>
      ))}
    </div>
  );
}
