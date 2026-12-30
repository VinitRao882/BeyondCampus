import { Link } from 'react-router-dom';
import { ArrowUpRight, Globe, Github, Instagram, Linkedin, Moon, Sun } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { BRAND } from '../config/brand';
import BrandLogo from './BrandLogo';

const SOCIAL_ICONS = {
  instagram: Instagram,
  linkedin: Linkedin,
  github: Github,
};

export default function Footer() {
  const { lang, toggleLang, t } = useI18n();
  const { isDark, toggleTheme } = useTheme();
  const { session } = useAuth();
  const f = t.footer;
  const role = session?.role;

  const platformLinks = role === 'candidate'
    ? [
        { to: '/candidate/dashboard', label: t.shell.navItems.candidateDashboard },
        { to: '/candidate/profile', label: t.shell.navItems.profile },
        { to: '/candidate/task', label: f.links.task },
        { to: '/candidate/proof-card', label: f.links.proofCard },
      ]
    : role === 'recruiter'
    ? [
        { to: '/recruiter/dashboard', label: f.links.shortlist },
        { to: '/recruiter/comparison', label: f.links.demo },
        { to: '/recruiter/reveal', label: f.links.reveal },
      ]
    : role === 'reviewer' || role === 'admin'
    ? [
        { to: '/reviewer/console', label: f.links.reviewer },
      ]
    : [
        { to: '/candidate/task', label: t.landing.ctaStart },
        { to: '/signup', label: t.shell.signUp },
        { to: '/login', label: t.shell.signIn },
      ];

  const secondaryLinks = [
    { to: '/verify', label: t.shell.navItems.verify },
    ...(!session ? [{ to: '/login?role=recruiter', label: t.authPage.roles.recruiter.label }] : []),
    ...(session ? [{ to: '/', label: t.shell.navItems.home }] : []),
  ];

  return (
    <footer className="lg-chrome relative z-10 border-t">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Link
              to="/"
              aria-label={`${BRAND.name} Home`}
              className="inline-flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#575757]"
            >
              <BrandLogo size="lg" showDivider showTagline />
            </Link>

            {BRAND.socials.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center gap-2">
                {BRAND.socials.map(({ name, href, key }) => {
                  const Icon = SOCIAL_ICONS[key] || ArrowUpRight;
                  return (
                    <a
                      key={name}
                      href={href}
                      target="_blank"
                      rel="noreferrer noopener"
                      aria-label={name}
                      title={name}
                      className="lg-pill inline-flex h-9 w-9 items-center justify-center text-[#403d39] transition-colors hover:text-[#eb5e28] dark:text-[#ccc5b9] dark:hover:text-[#ef7f53]"
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-2">
            <p className="text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">
              {f.platformHeading}
            </p>
            <ul className="mt-3 space-y-2.5">
              {platformLinks.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="text-[13px] text-[#575757] transition-colors hover:text-[#000000] dark:text-[#8f8f8f] dark:hover:text-[#e4e4e4]"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <p className="text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">
              {t.shell.navItems.verify}
            </p>
            <ul className="mt-3 space-y-2.5">
              {secondaryLinks.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="text-[13px] text-[#575757] transition-colors hover:text-[#000000] dark:text-[#8f8f8f] dark:hover:text-[#e4e4e4]"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <p className="text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">
              {f.controlsHeading}
            </p>
            <div className="mt-3 flex flex-col items-start gap-2.5">
              <button
                type="button"
                onClick={toggleLang}
                className="lg-pill inline-flex h-8 items-center gap-2 px-3.5 text-xs font-medium"
              >
                <Globe className="h-3.5 w-3.5 opacity-75" strokeWidth={1.6} aria-hidden="true" />
                <span>
                  {f.langLabel}: {lang === 'en' ? 'EN / हिं' : 'हिं / EN'}
                </span>
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="lg-pill inline-flex h-8 items-center gap-2 px-3.5 text-xs font-medium"
              >
                {isDark ? (
                  <Moon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Sun className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                )}
                <span>{isDark ? f.themeDark : f.themeLight}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-[#e0dcd4] dark:border-[#34312e]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-[11px] text-[#6a655e] sm:px-6 dark:text-[#928c84]">
          <span className="tabular-nums">{BRAND.copyrightText || `© ${new Date().getFullYear()} ${BRAND.name}. ${f.microBar}`}</span>
          {BRAND.socials.length > 0 && (
            <div className="flex flex-wrap items-center gap-4">
              {BRAND.socials.map(({ name, href }) => (
                <a
                  key={name}
                  href={href}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1 transition-colors hover:text-[#252422] dark:hover:text-[#fffcf2]"
                >
                  <span>{name}</span>
                  <ArrowUpRight className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
