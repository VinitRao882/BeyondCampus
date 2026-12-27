import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Code2,
  ClipboardCheck,
  Users,
  Wifi,
  ShieldCheck,
  EyeOff,
} from 'lucide-react';
import { useI18n } from '../hooks/useI18n';

export default function Landing() {
  const { t } = useI18n();

  const roles = [
    {
      key: 'candidate',
      to: '/candidate/task',
      Icon: Code2,
      accent: 'bg-emerald-50 text-[#065f46] border-emerald-200',
      ...t.landing.roles.candidate,
    },
    {
      key: 'reviewer',
      to: '/reviewer/console',
      Icon: ClipboardCheck,
      accent: 'bg-slate-100 text-slate-800 border-slate-200',
      ...t.landing.roles.reviewer,
    },
    {
      key: 'recruiter',
      to: '/recruiter/dashboard',
      Icon: Users,
      accent: 'bg-emerald-50 text-[#059669] border-emerald-200',
      ...t.landing.roles.recruiter,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
      {/* Hero */}
      <section className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-[#065f46]">
          {t.landing.eyebrow}
        </span>

        <h1 className="mt-5 text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl sm:leading-tight">
          {t.landing.headline}
        </h1>

        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
          {t.landing.subhead}
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            to="/candidate/task"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#065f46] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#059669] sm:w-auto"
          >
            <span>{t.landing.ctaStart}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/recruiter/comparison"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 shadow-xs transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900 sm:w-auto"
          >
            <span>{t.landing.ctaCompare}</span>
          </Link>
        </div>
      </section>

      {/* Lean Highlights Strip */}
      <section className="mx-auto mt-12 grid max-w-3xl grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <Wifi className="h-5 w-5 shrink-0 text-[#059669]" />
          <div>
            <p className="text-sm font-bold text-slate-900">
              {t.landing.stats.bundle}
            </p>
            <p className="text-xs text-slate-500">
              {t.landing.stats.bundleLabel}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <ShieldCheck className="h-5 w-5 shrink-0 text-[#059669]" />
          <div>
            <p className="text-sm font-bold text-slate-900">
              {t.landing.stats.webcam}
            </p>
            <p className="text-xs text-slate-500">
              {t.landing.stats.webcamLabel}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <EyeOff className="h-5 w-5 shrink-0 text-[#059669]" />
          <div>
            <p className="text-sm font-bold text-slate-900">
              {t.landing.stats.blind}
            </p>
            <p className="text-xs text-slate-500">
              {t.landing.stats.blindLabel}
            </p>
          </div>
        </div>
      </section>

      {/* Role Selector Cards */}
      <section className="mt-14">
        <h2 className="text-center text-sm font-semibold uppercase tracking-wider text-slate-500">
          {t.landing.chooseRole}
        </h2>
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
          {roles.map(({ key, to, Icon, accent, title, desc, action }) => (
            <Link
              key={key}
              to={to}
              className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-all hover:border-emerald-300 hover:shadow-md"
            >
              <span
                className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border ${accent}`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-lg font-bold text-slate-900">{title}</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                {desc}
              </p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#065f46] group-hover:text-[#059669]">
                <span>{action}</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
