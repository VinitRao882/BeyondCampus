import { useEffect, useRef } from 'react';

// Subtle system metadata tokens placed strictly around the outer margins
// so the central headline and card deck always stay readable.
const SYSTEM_TOKENS = [
  { text: 'BC-101 · 5/5 PASS', x: '4%', y: '14%' },
  { text: 'GET /invoice-summary', x: '78%', y: '13%' },
  { text: '[COLLEGE REDACTED]', x: '3%', y: '41%' },
  { text: 'EDITS / 30s · LIVE', x: '81%', y: '39%' },
  { text: 'IDB · OFFLINE SYNC', x: '4%', y: '68%' },
  { text: 'RFC 7515 · SHA-256', x: '80%', y: '67%' },
  { text: 'HTTP 404 ≠ 500', x: '6%', y: '88%' },
  { text: 'REVEAL GATE: LOCKED', x: '78%', y: '88%' },
];

const CELL_SIZE = 44;

/**
 * Interactive BeyondCampus verification background:
 *  - Base transparent architectural hairline grid (#064e3b at low opacity)
 *  - Cursor-reactive emerald spotlight grid & subtle node/telemetry crosshair canvas
 *  - Domain-specific margin telemetry tokens (redacted college, Judge0, JWS, IDB)
 *  - Zero external assets; sleeps when idle and honors prefers-reduced-motion.
 */
export default function InteractiveGridBg({ containerRef }) {
  const glowGridRef = useRef(null);
  const spotRef = useRef(null);
  const canvasRef = useRef(null);
  const tokenRefs = useRef([]);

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

    // Smoothed pointer position (starts resting softly behind the card deck)
    const target = { x: 0, y: 0, active: 0 };
    const current = { x: 0, y: 0, active: 0 };
    let rafId = null;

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
      updateCssVars();
      drawGridNodes();
    };

    const updateCssVars = () => {
      const px = `${current.x.toFixed(1)}px`;
      const py = `${current.y.toFixed(1)}px`;
      glowGrid.style.setProperty('--mx', px);
      glowGrid.style.setProperty('--my', py);
      glowGrid.style.opacity = String(0.18 + current.active * 0.82);

      spot.style.setProperty('--mx', px);
      spot.style.setProperty('--my', py);
      spot.style.opacity = String(current.active * 0.9);

      // Gently illuminate margin system tokens when the cursor passes nearby
      tokenRefs.current.forEach((el) => {
        if (!el) return;
        const tx = el.offsetLeft + el.offsetWidth / 2;
        const ty = el.offsetTop + el.offsetHeight / 2;
        const dist = Math.hypot(tx - current.x, ty - current.y);
        const proximity = Math.max(0, 1 - dist / 260) * current.active;
        el.style.color =
          proximity > 0.12
            ? `rgba(6, 78, 59, ${(0.45 + proximity * 0.5).toFixed(3)})`
            : '';
        el.style.borderColor =
          proximity > 0.12
            ? `rgba(5, 150, 105, ${(0.12 + proximity * 0.36).toFixed(3)})`
            : '';
        el.style.backgroundColor =
          proximity > 0.12
            ? `rgba(240, 253, 244, ${(0.55 + proximity * 0.4).toFixed(3)})`
            : '';
      });
    };

    const drawGridNodes = () => {
      ctx.clearRect(0, 0, width, height);
      if (current.active < 0.02) return;

      const radius = 210;
      const startCol = Math.max(0, Math.floor((current.x - radius) / CELL_SIZE));
      const endCol = Math.min(
        Math.ceil(width / CELL_SIZE),
        Math.ceil((current.x + radius) / CELL_SIZE)
      );
      const startRow = Math.max(0, Math.floor((current.y - radius) / CELL_SIZE));
      const endRow = Math.min(
        Math.ceil(height / CELL_SIZE),
        Math.ceil((current.y + radius) / CELL_SIZE)
      );

      // Find nearest grid cell intersection to draw subtle audit crosshair
      const snapX = Math.round(current.x / CELL_SIZE) * CELL_SIZE;
      const snapY = Math.round(current.y / CELL_SIZE) * CELL_SIZE;

      // Softly highlight nearby grid cell intersections
      for (let c = startCol; c <= endCol; c += 1) {
        const gx = c * CELL_SIZE;
        for (let r = startRow; r <= endRow; r += 1) {
          const gy = r * CELL_SIZE;
          const dist = Math.hypot(gx - current.x, gy - current.y);
          if (dist > radius) continue;

          const falloff = 1 - dist / radius;
          const alpha = falloff * falloff * 0.55 * current.active;

          // Tiny verification dot at each nearby intersection
          ctx.fillStyle = `rgba(5, 150, 105, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(gx, gy, 1.1 + falloff * 1.4, 0, Math.PI * 2);
          ctx.fill();

          // Subtle diagonal telemetry connector on select lattice nodes
          if ((c + r) % 3 === 0 && falloff > 0.38) {
            ctx.strokeStyle = `rgba(6, 95, 70, ${(alpha * 0.32).toFixed(3)})`;
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.moveTo(gx, gy);
            ctx.lineTo(gx + CELL_SIZE, gy);
            ctx.stroke();
          }
        }
      }

      // Snap crosshair + highlighted cell frame around pointer (audit lens feel)
      const cellX = Math.floor(current.x / CELL_SIZE) * CELL_SIZE;
      const cellY = Math.floor(current.y / CELL_SIZE) * CELL_SIZE;
      ctx.fillStyle = `rgba(187, 247, 208, ${(0.22 * current.active).toFixed(3)})`;
      ctx.fillRect(cellX + 1, cellY + 1, CELL_SIZE - 2, CELL_SIZE - 2);

      ctx.strokeStyle = `rgba(6, 78, 59, ${(0.24 * current.active).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(cellX + 0.5, cellY + 0.5, CELL_SIZE - 1, CELL_SIZE - 1);

      // Tiny precision crosshair tick at nearest vertex
      ctx.strokeStyle = `rgba(5, 150, 105, ${(0.6 * current.active).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(snapX - 6, snapY);
      ctx.lineTo(snapX + 6, snapY);
      ctx.moveTo(snapX, snapY - 6);
      ctx.lineTo(snapX, snapY + 6);
      ctx.stroke();
    };

    const tick = () => {
      const ease = 0.14;
      current.x += (target.x - current.x) * ease;
      current.y += (target.y - current.y) * ease;
      current.active += (target.active - current.active) * 0.12;

      updateCssVars();
      drawGridNodes();

      const stillMoving =
        Math.abs(target.x - current.x) > 0.25 ||
        Math.abs(target.y - current.y) > 0.25 ||
        Math.abs(target.active - current.active) > 0.01;

      if (stillMoving) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const wake = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handlePointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      const rect = container.getBoundingClientRect();
      target.x = e.clientX - rect.left;
      target.y = e.clientY - rect.top;
      target.active = 1;
      wake();
    };

    const handlePointerLeave = () => {
      target.active = 0;
      wake();
    };

    resize();
    window.addEventListener('resize', resize);
    container.addEventListener('pointermove', handlePointerMove, { passive: true });
    container.addEventListener('pointerleave', handlePointerLeave);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);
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

      {/* Layer 6: Interactive Canvas Nodes, Connectors & Snap Crosshair */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Layer 7: Delicate Concentric Verification Arcs behind Card Fan */}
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
          strokeOpacity="0.07"
          strokeWidth="1"
        />
        <circle
          cx="580"
          cy="580"
          r="530"
          stroke="#064e3b"
          strokeOpacity="0.05"
          strokeWidth="1"
          strokeDasharray="4 8"
        />
      </svg>

      {/* Layer 8: Quiet System Telemetry Watermark Tokens in Outer Margins */}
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
