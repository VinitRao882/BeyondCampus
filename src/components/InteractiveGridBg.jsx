import { useEffect, useRef } from 'react';

/**
 * Restrained architectural hairline grid with a subtle pointer-reactive lens.
 * Respects prefers-reduced-motion and skips heavy loops/floating shapes.
 */
export default function InteractiveGridBg({ containerRef }) {
  const activeGridRef = useRef(null);

  useEffect(() => {
    const container = containerRef?.current;
    const activeGrid = activeGridRef.current;
    if (!container || !activeGrid) return;

    const reducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    )?.matches;
    if (reducedMotion) return;

    const handleMove = (e) => {
      if (e.pointerType === 'touch') return;
      const rect = container.getBoundingClientRect();
      activeGrid.style.setProperty('--mx', `${(e.clientX - rect.left).toFixed(0)}px`);
      activeGrid.style.setProperty('--my', `${(e.clientY - rect.top).toFixed(0)}px`);
      activeGrid.style.opacity = '1';
    };

    const handleLeave = () => {
      activeGrid.style.opacity = '0';
    };

    container.addEventListener('pointermove', handleMove, { passive: true });
    container.addEventListener('pointerleave', handleLeave);

    return () => {
      container.removeEventListener('pointermove', handleMove);
      container.removeEventListener('pointerleave', handleLeave);
    };
  }, [containerRef]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      <div className="bc-bg-grid absolute inset-0" />
      <div
        ref={activeGridRef}
        className="bc-bg-grid-active absolute inset-0 transition-opacity duration-300"
      />
    </div>
  );
}
