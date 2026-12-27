import { useEffect, useRef } from 'react';
import {
  Code2,
  ShieldCheck,
  EyeOff,
  Mic,
  Database,
  Terminal,
  Lock,
  Activity,
} from 'lucide-react';

// Subtle system metadata tokens placed strictly around the outer margins
const SYSTEM_TOKENS = [
  { text: 'BC-101 · 5/5 PASS', x: '4%', y: '13%' },
  { text: 'GET /invoice-summary', x: '78%', y: '12%' },
  { text: '[COLLEGE REDACTED]', x: '2.5%', y: '42%' },
  { text: 'EDITS / 30s · LIVE', x: '81%', y: '40%' },
  { text: 'IDB · OFFLINE SYNC', x: '3.5%', y: '70%' },
  { text: 'RFC 7515 · SHA-256', x: '80%', y: '69%' },
  { text: 'HTTP 404 ≠ 500', x: '6%', y: '89%' },
  { text: 'REVEAL GATE: LOCKED', x: '77%', y: '89%' },
];

// Floating domain icons positioned cleanly in outer margins with spatial parallax depth
const FLOATING_ICONS = [
  { Icon: Code2, x: '9%', y: '22%', depth: 18, anim: 'bc-float-a', delay: '0s' },
  { Icon: Terminal, x: '87%', y: '21%', depth: -16, anim: 'bc-float-b', delay: '0.8s' },
  { Icon: ShieldCheck, x: '13%', y: '34%', depth: 14, anim: 'bc-float-b', delay: '0.5s' },
  { Icon: Lock, x: '83%', y: '33%', depth: -14, anim: 'bc-float-a', delay: '1.1s' },
  { Icon: EyeOff, x: '4%', y: '58%', depth: 22, anim: 'bc-float-b', delay: '1.2s' },
  { Icon: Activity, x: '92%', y: '56%', depth: -20, anim: 'bc-float-a', delay: '0.4s' },
  { Icon: Database, x: '10%', y: '79%', depth: 16, anim: 'bc-float-a', delay: '1.6s' },
  { Icon: Mic, x: '88%', y: '78%', depth: -16, anim: 'bc-float-b', delay: '2.1s' },
];

const CELL_SIZE = 44;
const MOTE_COUNT = 20;

/**
 * Interactive BeyondCampus verification background:
 *  - Base transparent architectural hairline grid (#064e3b at low opacity)
 *  - Cursor-reactive emerald spotlight grid & node/crosshair canvas
 *  - Click-triggered emerald verification pulse rings
 *  - Sparse floating telemetry motes with subtle cursor repulsion
 *  - Floating parallax domain icons & decorative SVG verification graphics
 *  - Margin system metadata tokens illuminated on cursor proximity
 *  - Respects prefers-reduced-motion and ignores touch pointer lag.
 */
export default function InteractiveGridBg({ containerRef }) {
  const glowGridRef = useRef(null);
  const spotRef = useRef(null);
  const canvasRef = useRef(null);
  const tokenRefs = useRef([]);
  const iconWrapRefs = useRef([]);
  const iconCardRefs = useRef([]);

  useEffect(() => {
    const container = containerRef?.current;
    const canvas = canvasRef.current;
    const glowGrid = glowGridRef.current;
    const spot = spotRef.current;
    if (!container || !canvas || !glowGrid || !spot) return;

    const reducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    )?.matches;
    if (reducedMotion) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;

    const target = { x: 0, y: 0, active: 0 };
    const current = { x: 0, y: 0, active: 0 };
    const ripples = [];
    const motes = [];
    let rafId = null;

    const initMotes = () => {
      motes.length = 0;
      for (let i = 0; i < MOTE_COUNT; i += 1) {
        motes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.22,
          vy: -0.15 - Math.random() * 0.28,
          r: 1.2 + Math.random() * 1.6,
          alpha: 0.14 + Math.random() * 0.24,
        });
      }
    };

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (current.x === 0 && current.y === 0) {
        current.x = width * 0.5;
        current.y = height * 0.62;
        target.x = current.x;
        target.y = current.y;
      }
      initMotes();
      updateDomLayers();
    };

    const updateDomLayers = () => {
      const px = `${current.x.toFixed(1)}px`;
      const py = `${current.y.toFixed(1)}px`;
      glowGrid.style.setProperty('--mx', px);
      glowGrid.style.setProperty('--my', py);
      glowGrid.style.opacity = String(0.18 + current.active * 0.82);

      spot.style.setProperty('--mx', px);
      spot.style.setProperty('--my', py);
      spot.style.opacity = String(current.active * 0.92);

      // Normalized pointer offset (-1 to 1) for subtle 3D icon parallax
      const nx = width ? (current.x / width - 0.5) * 2 : 0;
      const ny = height ? (current.y / height - 0.5) * 2 : 0;

      // Gently illuminate margin system tokens on cursor proximity
      tokenRefs.current.forEach((el) => {
        if (!el) return;
        const tx = el.offsetLeft + el.offsetWidth / 2;
        const ty = el.offsetTop + el.offsetHeight / 2;
        const dist = Math.hypot(tx - current.x, ty - current.y);
        const proximity = Math.max(0, 1 - dist / 260) * current.active;
        el.style.color =
          proximity > 0.1
            ? `rgba(6, 78, 59, ${(0.45 + proximity * 0.52).toFixed(3)})`
            : '';
        el.style.borderColor =
          proximity > 0.1
            ? `rgba(5, 150, 105, ${(0.12 + proximity * 0.42).toFixed(3)})`
            : '';
        el.style.backgroundColor =
          proximity > 0.1
            ? `rgba(240, 253, 244, ${(0.55 + proximity * 0.42).toFixed(3)})`
            : '';
      });

      // Apply parallax shift & proximity glow to floating domain icons
      FLOATING_ICONS.forEach((item, idx) => {
        const wrap = iconWrapRefs.current[idx];
        const card = iconCardRefs.current[idx];
        if (!wrap || !card) return;

        const shiftX = nx * item.depth * current.active;
        const shiftY = ny * item.depth * 0.7 * current.active;
        wrap.style.transform = `translate3d(${shiftX.toFixed(1)}px, ${shiftY.toFixed(1)}px, 0)`;

        const cx = wrap.offsetLeft + wrap.offsetWidth / 2 + shiftX;
        const cy = wrap.offsetTop + wrap.offsetHeight / 2 + shiftY;
        const dist = Math.hypot(cx - current.x, cy - current.y);
        const proximity = Math.max(0, 1 - dist / 240) * current.active;

        card.style.borderColor =
          proximity > 0.08
            ? `rgba(5, 150, 105, ${(0.14 + proximity * 0.46).toFixed(3)})`
            : '';
        card.style.color =
          proximity > 0.08
            ? `rgba(6, 78, 59, ${(0.48 + proximity * 0.5).toFixed(3)})`
            : '';
        card.style.backgroundColor =
          proximity > 0.08
            ? `rgba(236, 253, 245, ${(0.72 + proximity * 0.28).toFixed(3)})`
            : '';
        card.style.boxShadow =
          proximity > 0.08
            ? `0 10px 24px -10px rgba(5, 150, 105, ${(proximity * 0.35).toFixed(3)})`
            : '';
      });
    };

    const drawCanvas = (now) => {
      ctx.clearRect(0, 0, width, height);

      // 1. Sparse upward-drifting emerald telemetry motes with gentle cursor repulsion
      for (let i = 0; i < motes.length; i += 1) {
        const m = motes[i];
        m.x += m.vx;
        m.y += m.vy;

        if (current.active > 0.05) {
          const dx = m.x - current.x;
          const dy = m.y - current.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.1 && dist < 140) {
            const push = (1 - dist / 140) * 0.85 * current.active;
            m.x += (dx / dist) * push;
            m.y += (dy / dist) * push;
          }
        }

        if (m.y < -8) {
          m.y = height + 8;
          m.x = Math.random() * width;
        }
        if (m.x < -8) m.x = width + 8;
        if (m.x > width + 8) m.x = -8;

        ctx.fillStyle = `rgba(5, 150, 105, ${m.alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Cursor-reactive grid intersection dots, traces & audit crosshair
      if (current.active >= 0.02) {
        const radius = 220;
        const startCol = Math.max(
          0,
          Math.floor((current.x - radius) / CELL_SIZE)
        );
        const endCol = Math.min(
          Math.ceil(width / CELL_SIZE),
          Math.ceil((current.x + radius) / CELL_SIZE)
        );
        const startRow = Math.max(
          0,
          Math.floor((current.y - radius) / CELL_SIZE)
        );
        const endRow = Math.min(
          Math.ceil(height / CELL_SIZE),
          Math.ceil((current.y + radius) / CELL_SIZE)
        );

        for (let c = startCol; c <= endCol; c += 1) {
          const gx = c * CELL_SIZE;
          for (let r = startRow; r <= endRow; r += 1) {
            const gy = r * CELL_SIZE;
            const dist = Math.hypot(gx - current.x, gy - current.y);
            if (dist > radius) continue;

            const falloff = 1 - dist / radius;
            const alpha = falloff * falloff * 0.56 * current.active;

            ctx.fillStyle = `rgba(5, 150, 105, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(gx, gy, 1.1 + falloff * 1.4, 0, Math.PI * 2);
            ctx.fill();

            if ((c + r) % 3 === 0 && falloff > 0.36) {
              ctx.strokeStyle = `rgba(6, 95, 70, ${(alpha * 0.34).toFixed(3)})`;
              ctx.lineWidth = 0.75;
              ctx.beginPath();
              ctx.moveTo(gx, gy);
              ctx.lineTo(gx + CELL_SIZE, gy);
              ctx.stroke();
            }
          }
        }

        // Highlighted cell frame + precision snap crosshair
        const cellX = Math.floor(current.x / CELL_SIZE) * CELL_SIZE;
        const cellY = Math.floor(current.y / CELL_SIZE) * CELL_SIZE;
        ctx.fillStyle = `rgba(187, 247, 208, ${(0.22 * current.active).toFixed(3)})`;
        ctx.fillRect(cellX + 1, cellY + 1, CELL_SIZE - 2, CELL_SIZE - 2);
        ctx.strokeStyle = `rgba(6, 78, 59, ${(0.24 * current.active).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.strokeRect(cellX + 0.5, cellY + 0.5, CELL_SIZE - 1, CELL_SIZE - 1);

        const snapX = Math.round(current.x / CELL_SIZE) * CELL_SIZE;
        const snapY = Math.round(current.y / CELL_SIZE) * CELL_SIZE;
        ctx.strokeStyle = `rgba(5, 150, 105, ${(0.62 * current.active).toFixed(3)})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(snapX - 6, snapY);
        ctx.lineTo(snapX + 6, snapY);
        ctx.moveTo(snapX, snapY - 6);
        ctx.lineTo(snapX, snapY + 6);
        ctx.stroke();
      }

      // 3. Click-triggered verification pulse ripples
      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const rp = ripples[i];
        const elapsed = now - rp.start;
        const t = elapsed / rp.duration;
        if (t >= 1) {
          ripples.splice(i, 1);
          continue;
        }
        const eased = 1 - Math.pow(1 - t, 3);
        const radius = 12 + eased * 180;
        const alpha = (1 - t) * 0.42;

        ctx.strokeStyle = `rgba(5, 150, 105, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.25 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    };

    const tick = (now) => {
      const ease = 0.14;
      current.x += (target.x - current.x) * ease;
      current.y += (target.y - current.y) * ease;
      current.active += (target.active - current.active) * 0.12;

      updateDomLayers();
      drawCanvas(now);

      rafId = window.requestAnimationFrame(tick);
    };

    const handlePointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      const rect = container.getBoundingClientRect();
      target.x = e.clientX - rect.left;
      target.y = e.clientY - rect.top;
      target.active = 1;
    };

    const handlePointerLeave = () => {
      target.active = 0;
    };

    const handlePointerDown = (e) => {
      const rect = container.getBoundingClientRect();
      ripples.push({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        start: performance.now(),
        duration: 720,
      });
    };

    resize();
    rafId = window.requestAnimationFrame(tick);

    window.addEventListener('resize', resize);
    container.addEventListener('pointermove', handlePointerMove, {
      passive: true,
    });
    container.addEventListener('pointerleave', handlePointerLeave);
    container.addEventListener('pointerdown', handlePointerDown, {
      passive: true,
    });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);
      container.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [containerRef]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      {/* Layer 1: Calm Base Architectural Grid */}
      <div className="bc-bg-grid absolute inset-0" />

      {/* Layer 2: Dynamic Emerald Grid Revealed by Cursor Lens */}
      <div ref={glowGridRef} className="bc-bg-grid-active absolute inset-0" />

      {/* Layer 3: Subtle Soft Emerald Radial Cursor Spotlight */}
      <div ref={spotRef} className="bc-cursor-spot absolute inset-0" />

      {/* Layer 4: Fine Dot Matrix Behind Card Deck */}
      <div className="bc-bg-dots absolute inset-0" />

      {/* Layer 5: Diffuse Mint Ambient Glow (gentle drift) */}
      <div className="bc-mint-glow bc-glow-drift absolute inset-x-0 bottom-0 top-[24%]" />

      {/* Layer 6: Interactive Canvas (motes, grid nodes, crosshair, click ripples) */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Layer 7: Delicate Geometric Verification Graphics */}
      <svg
        className="absolute bottom-[-220px] left-1/2 hidden h-[640px] w-[1160px] -translate-x-1/2 md:block"
        viewBox="0 0 1160 640"
        fill="none"
      >
        <circle
          cx="580"
          cy="580"
          r="430"
          stroke="#064e3b"
          strokeOpacity="0.075"
          strokeWidth="1"
        />
        <circle
          cx="580"
          cy="580"
          r="530"
          stroke="#064e3b"
          strokeOpacity="0.055"
          strokeWidth="1"
          strokeDasharray="4 8"
        />
      </svg>

      {/* Slow-Rotating Cryptographic Seal Graphic (lower-right margin) */}
      <svg
        className="bc-slow-spin absolute -right-12 top-[34%] hidden h-56 w-56 opacity-60 lg:block"
        viewBox="0 0 220 220"
        fill="none"
      >
        <circle
          cx="110"
          cy="110"
          r="92"
          stroke="#064e3b"
          strokeOpacity="0.1"
          strokeWidth="1"
          strokeDasharray="3 7"
        />
        <polygon
          points="110,28 181,69 181,151 110,192 39,151 39,69"
          stroke="#059669"
          strokeOpacity="0.12"
          strokeWidth="1"
        />
      </svg>

      {/* Subtle Voice Viva Waveform Graphic (lower-left margin) */}
      <svg
        className="absolute left-[2%] top-[50%] hidden h-16 w-28 opacity-55 lg:block"
        viewBox="0 0 112 64"
        fill="none"
      >
        {[8, 18, 28, 38, 48, 58, 68, 78, 88, 98].map((x, i) => {
          const heights = [12, 26, 40, 22, 48, 30, 18, 36, 20, 12];
          const h = heights[i];
          const y = (64 - h) / 2;
          return (
            <rect
              key={x}
              x={x}
              y={y}
              width="3.5"
              height={h}
              rx="2"
              fill="#064e3b"
              fillOpacity={0.08 + (i % 3) * 0.03}
            />
          );
        })}
      </svg>

      {/* Layer 8: Floating Parallax Domain Icons */}
      {FLOATING_ICONS.map(({ Icon, x, y, anim, delay }, idx) => (
        <div
          key={`${x}-${y}`}
          ref={(el) => {
            iconWrapRefs.current[idx] = el;
          }}
          style={{ left: x, top: y }}
          className="absolute hidden lg:block"
        >
          <div
            ref={(el) => {
              iconCardRefs.current[idx] = el;
            }}
            style={{ animationDelay: delay }}
            className={`${anim} flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-950/[0.09] bg-white/70 text-[#064e3b]/45 shadow-[0_6px_18px_-10px_rgba(6,78,59,0.18)]`}
          >
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.5} />
          </div>
        </div>
      ))}

      {/* Layer 9: Quiet System Telemetry Watermark Tokens in Outer Margins */}
      {SYSTEM_TOKENS.map((token, idx) => (
        <span
          key={token.text}
          ref={(el) => {
            tokenRefs.current[idx] = el;
          }}
          style={{ left: token.x, top: token.y }}
          className="font-mono-tabular absolute hidden select-none rounded-[5px] border border-emerald-950/[0.08] bg-white/55 px-2 py-0.5 text-[10px] font-medium tracking-[0.04em] text-[#064e3b]/45 lg:inline-flex"
        >
          {token.text}
        </span>
      ))}
    </div>
  );
}
