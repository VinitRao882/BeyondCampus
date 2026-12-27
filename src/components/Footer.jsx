import { Link } from 'react-router-dom';
import { ArrowUpRight, Globe, Moon, Sun } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import { useTheme } from '../context/ThemeContext';
import BrandLogo from './BrandLogo';

export default function Footer() {
  const { lang, toggleLang, t } = useI18n();
  const { isDark, toggleTheme } = useTheme();
  const f = t.footer;

  const platformLinks = [
    { to: '/candidate/task', label: f.links.task },
    { to: '/candidate/viva', label: f.links.viva },
    { to: '/candidate/proof-card', label: f.links.proofCard },
    { to: '/reviewer/console', label: f.links.reviewer },
  ];

  const evaluationLinks = [
    { to: '/recruiter/dashboard', label: f.links.shortlist },
    { to: '/recruiter/comparison', label: f.links.demo },
    { to: '/recruiter/reveal', label: f.links.reveal },
    { to: '/signup', label: 'Sign up (All roles)' },
  ];

  return (
    <footer className="lg-chrome relative z-10 border-t">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Link to="/" aria-label="BeyondCampus Home" className="inline-flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#575757]">
              <BrandLogo size="lg" showDivider showTagline />
            </Link>
            <div className="mt-4">
              <span className="lg-well inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-[11px] font-medium text-[#464646] dark:text-[#8f8f8f]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#000000] dark:bg-[#e4e4e4]" aria-hidden="true" />
                <span>{f.pwaStatus}</span>
              </span>
            </div>
          </div>

          <div className="lg:col-span-2">
            <p className="text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">{f.platformHeading}</p>
            <ul className="mt-3 space-y-2.5">
              {platformLinks.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className="text-[13px] text-[#575757] transition-colors hover:text-[#000000] dark:text-[#8f8f8f] dark:hover:text-[#e4e4e4]">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <p className="text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">{f.evaluationHeading}</p>
            <ul className="mt-3 space-y-2.5">
              {evaluationLinks.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className="text-[13px] text-[#575757] transition-colors hover:text-[#000000] dark:text-[#8f8f8f] dark:hover:text-[#e4e4e4]">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <p className="text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">{f.controlsHeading}</p>
            <div className="mt-3 flex flex-col items-start gap-2.5">
              <button type="button" onClick={toggleLang} className="lg-pill inline-flex h-8 items-center gap-2 px-3.5 text-xs font-medium">
                <Globe className="h-3.5 w-3.5 opacity-75" strokeWidth={1.6} aria-hidden="true" />
                <span>{f.langLabel}: {lang === 'en' ? 'EN / हिं' : 'हिं / EN'}</span>
              </button>
              <button type="button" onClick={toggleTheme} className="lg-pill inline-flex h-8 items-center gap-2 px-3.5 text-xs font-medium">
                {isDark ? <Moon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" /> : <Sun className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />}
                <span>{isDark ? f.themeDark : f.themeLight}</span>
              </button>
              <a
                href="https://github.com/VinitRao882/BeyondCampus"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#000000] transition-colors hover:text-[#575757] dark:text-[#e4e4e4] dark:hover:text-[#a7a7a7]"
              >
                <span>{f.github}</span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-[#bcbcbc] dark:border-[#232323]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-[11px] text-[#575757] sm:px-6 dark:text-[#7a7a7a]">
          <span className="tabular-nums">{f.microBar}</span>
          <span className="font-mono-tabular">github.com/VinitRao882/BeyondCampus</span>
        </div>
      </div>
    </footer>
  );
}
