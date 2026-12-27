import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

/**
 * Compact hairline sliding Sun/Moon toggle switch.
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
      className="relative inline-flex h-7 w-12 shrink-0 items-center justify-between rounded-full border border-[#E4E4E7] bg-[#EFEFF1] p-0.5 transition-colors duration-150 hover:border-[#D4D4D8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 active:scale-[0.97] dark:border-[#222226] dark:bg-[#1A1A1F] dark:hover:border-[#323238] dark:focus-visible:ring-[#10B981]/40"
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-[2px] left-[2px] h-5 w-5 rounded-full transition-[transform,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isDark
            ? 'translate-x-5 bg-[#2A2A31]'
            : 'translate-x-0 bg-white border border-[#E4E4E7]'
        }`}
      />
      <span className="relative z-10 inline-flex h-5 w-5 items-center justify-center">
        <Sun
          className={`h-3 w-3 transition-colors duration-150 ${
            isDark ? 'text-[#8A8A93]' : 'text-[#D97706]'
          }`}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </span>
      <span className="relative z-10 inline-flex h-5 w-5 items-center justify-center">
        <Moon
          className={`h-3 w-3 transition-colors duration-150 ${
            isDark ? 'text-[#F4F4F5]' : 'text-[#64748B]'
          }`}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </span>
    </button>
  );
}
