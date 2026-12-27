import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

/**
 * Pixel-symmetric Apple Liquid Glass Sun / Moon sliding switch.
 * Uses grid-cols-2 + w-[calc(50%-2px)] thumb for mathematically centered icons.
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
      className="lg-group relative inline-grid h-8 w-16 shrink-0 grid-cols-2 items-center p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 active:scale-[0.97] dark:focus-visible:ring-[#10B981]/40"
    >
      {/* Liquid Glass sliding thumb */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-full transition-[transform,background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isDark
            ? 'translate-x-full border border-white/25 bg-gradient-to-b from-white/22 to-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_2px_6px_rgba(0,0,0,0.45)]'
            : 'translate-x-0 border border-slate-900/10 bg-gradient-to-b from-white to-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_1px_4px_rgba(15,23,42,0.16)]'
        }`}
      />

      <span className="relative z-10 grid h-full w-full place-items-center">
        <Sun
          className={`h-3.5 w-3.5 transition-colors duration-200 ${
            isDark ? 'text-[#A1A1AA]' : 'text-[#D97706]'
          }`}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      </span>

      <span className="relative z-10 grid h-full w-full place-items-center">
        <Moon
          className={`h-3.5 w-3.5 transition-colors duration-200 ${
            isDark ? 'text-[#34D399]' : 'text-[#64748B]'
          }`}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      </span>
    </button>
  );
}
