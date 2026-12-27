import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

/**
 * Animated two-state Sun/Moon sliding pill switch.
 * Uses CSS transform only for GPU-friendly, crisp motion.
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
      className="relative inline-flex h-8 w-14 shrink-0 items-center justify-between rounded-full border border-slate-900/10 bg-slate-100 p-1 transition-colors duration-200 hover:border-slate-900/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B]/40 active:scale-[0.97] dark:border-white/10 dark:bg-[#192334] dark:hover:border-white/20 dark:focus-visible:ring-emerald-400/50"
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-[3px] left-[3px] h-6 w-6 rounded-full shadow-[0_1px_2px_rgba(15,23,42,0.14)] transition-[transform,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isDark
            ? 'translate-x-6 bg-[#10B981]'
            : 'translate-x-0 bg-white'
        }`}
      />
      <span className="relative z-10 inline-flex h-6 w-6 items-center justify-center">
        <Sun
          className={`h-3.5 w-3.5 transition-[color,transform] duration-200 ${
            isDark
              ? 'rotate-12 text-[#8896AA]'
              : 'rotate-0 text-[#B45309]'
          }`}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </span>
      <span className="relative z-10 inline-flex h-6 w-6 items-center justify-center">
        <Moon
          className={`h-3.5 w-3.5 transition-[color,transform] duration-200 ${
            isDark
              ? 'rotate-0 text-[#042F2E]'
              : '-rotate-12 text-slate-500'
          }`}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </span>
    </button>
  );
}
