import { useI18n } from '../hooks/useI18n';

export default function LangToggle() {
  const { lang, toggleLang, t } = useI18n();
  const isHindi = lang === 'hi';
  const label = isHindi
    ? t.shell.langToEnglish || 'Switch language to English'
    : t.shell.langToHindi || 'Switch language to Hindi';

  return (
    <button
      type="button"
      onClick={toggleLang}
      role="switch"
      aria-checked={isHindi}
      aria-label={label}
      title={label}
      className="lg-group relative inline-grid h-8 w-16 shrink-0 grid-cols-2 items-center p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] active:scale-[0.97]"
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-full transition-[transform,background-color,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isHindi
            ? 'translate-x-full border border-[#d6d0c6] bg-[#fffefc] shadow-xs dark:border-[#6a655e] dark:bg-[#403d39]'
            : 'translate-x-0 border border-[#d6d0c6] bg-[#fffefc] shadow-xs dark:border-[#6a655e] dark:bg-[#403d39]'
        }`}
      />
      <span
        className={`relative z-10 grid h-full w-full place-items-center text-[11px] font-semibold leading-none transition-colors duration-200 ${
          isHindi
            ? 'text-[#928c84] dark:text-[#807d76]'
            : 'text-[#eb5e28] dark:text-[#fffcf2]'
        }`}
      >
        EN
      </span>
      <span
        className={`relative z-10 grid h-full w-full place-items-center text-[11px] font-semibold leading-none transition-colors duration-200 ${
          isHindi
            ? 'text-[#eb5e28] dark:text-[#fffcf2]'
            : 'text-[#928c84] dark:text-[#807d76]'
        }`}
      >
        हिं
      </span>
    </button>
  );
}
