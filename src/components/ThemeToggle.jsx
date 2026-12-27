import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

/**
 * Pixel-symmetric dual-segment sliding Sun / Moon toggle switch.
 * Uses a CSS grid-cols-2 track with w-[calc(50%-2px)] thumb so icons and thumb
 * remain mathematically centered at every zoom level.
 */
export default function ThemeToggle() {
  const { isDark, toggleTheme } = useTheme();
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      role="switch"
      aria-checked={isDark}
      aria-label={label}
      title={label}
      className="relative inline-grid h-8 w-16 shrink-0 grid-cols-2 items-center rounded-full border border-[#C8CDD5] bg-[#E5E7EB] p-0.5 transition-colors duration-200 hover:border-[#9CA3AF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 active:scale-[0.97] dark:border-[#303038] dark:bg-[#17171C] dark:hover:border-[#454552] dark:focus-visible:ring-[#10B981]/40"
    >
      {/* Perfectly centered sliding thumb */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-full transition-[transform,background-color,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isDark
            ? 'translate-x-full border border-[#10B981]/35 bg-[#0B221A]'
            : 'translate-x-0 border border-[#D1D5DB] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.12)]'
        }`}
      />

      {/* Light icon cell */}
      <span className="relative z-10 grid h-full w-full place-items-center">
        <Sun
          className={`h-3.5 w-3.5 transition-colors duration-200 ${
            isDark ? 'text-[#71717A]' : 'text-[#D97706]'
          }`}
          strokeWidth={1.8}
          aria-hidden="true"
        />
      </span>

      {/* Dark icon cell */}
      <span className="relative z-10 grid h-full w-full place-items-center">
        <Moon
          className={`h-3.5 w-3.5 transition-colors duration-200 ${
            isDark ? 'text-[#10B981]' : 'text-[#64748B]'
          }`}
          strokeWidth={1.8}
          aria-hidden="true"
        />
      </span>
    </button>
  );
}
