import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../hooks/useI18n';

export default function ThemeToggle() {
  const { isDark, toggleTheme } = useTheme();
  const { t } = useI18n();
  const label = isDark ? t.shell.themeToLight : t.shell.themeToDark;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      role="switch"
      aria-checked={isDark}
      aria-label={label}
      title={label}
      className="lg-group relative inline-grid h-8 w-16 shrink-0 grid-cols-2 items-center p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] active:scale-[0.97]"
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-full transition-[transform,background-color,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isDark
            ? 'translate-x-full border border-[#6a655e] bg-[#403d39]'
            : 'translate-x-0 border border-[#d6d0c6] bg-[#fffefc] shadow-xs'
        }`}
      />
      <span className="relative z-10 grid h-full w-full place-items-center">
        <Sun
          className={`h-3.5 w-3.5 transition-colors duration-200 ${
            isDark ? 'text-[#807d76]' : 'text-[#eb5e28]'
          }`}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      </span>
      <span className="relative z-10 grid h-full w-full place-items-center">
        <Moon
          className={`h-3.5 w-3.5 transition-colors duration-200 ${
            isDark ? 'text-[#fffcf2]' : 'text-[#928c84]'
          }`}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      </span>
    </button>
  );
}
