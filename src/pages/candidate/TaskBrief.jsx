import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  CheckCircle2,
  Database,
  Layers,
  FlaskConical,
} from 'lucide-react';
import { set } from 'idb-keyval';
import { useI18n } from '../../hooks/useI18n';
import { fetchTaskBrief } from '../../services/api';
import StepRail from '../../components/StepRail';

export default function TaskBrief() {
  const { lang, t } = useI18n();
  const [task, setTask] = useState(null);
  const [cached, setCached] = useState(false);

  useEffect(() => {
    let active = true;
    fetchTaskBrief('task-fastapi-001').then(async (data) => {
      if (!active) return;
      setTask(data);
      try {
        await set(`beyondcampus:brief:${data.id}`, data);
        if (active) setCached(true);
      } catch {
        // Ignore storage errors in strict private mode
      }
    });
    return () => {
      active = false;
    };
  }, []);

  if (!task) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <StepRail current="task" />
        <div className="h-52 rounded-2xl border border-slate-900/[0.08] bg-white dark:border-white/[0.09] dark:bg-[#111926]" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-[#A3B1C2] dark:hover:text-[#EEF2F6]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          <span>{t.task.backHome}</span>
        </Link>
        <span className="font-mono-tabular rounded-md border border-slate-900/[0.08] bg-white px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-white/[0.09] dark:bg-[#111926] dark:text-[#A3B1C2]">
          {task.id}
        </span>
      </div>

      <StepRail current="task" />

      {/* Task Header Card */}
      <section className="bc-enter rounded-2xl border border-slate-900/[0.08] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-8 dark:border-white/[0.09] dark:bg-[#111926] dark:shadow-none">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full border border-emerald-200/90 bg-emerald-50 px-3 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/12 dark:text-emerald-300">
            {task.difficulty[lang]}
          </span>
          {cached && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-0.5 text-xs font-medium text-slate-700 dark:border-white/10 dark:bg-[#192334] dark:text-[#A3B1C2]">
              <Database
                className="h-3.5 w-3.5 text-[#059669] dark:text-[#34D399]"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span>{t.task.cachedBadge}</span>
            </span>
          )}
        </div>

        <h1 className="mt-4 text-2xl font-medium tracking-[-0.02em] text-slate-900 sm:text-3xl dark:text-[#EEF2F6]">
          {task.title[lang]}
        </h1>

        <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-slate-600 dark:text-[#A3B1C2]">
          {task.summary[lang]}
        </p>

        {/* Metadata Strip */}
        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-900/[0.07] pt-5 sm:grid-cols-3 dark:border-white/[0.07]">
          <div className="flex items-start gap-2.5 text-sm">
            <Layers
              className="mt-0.5 h-4 w-4 shrink-0 text-[#059669] dark:text-[#34D399]"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <div>
              <span className="block text-xs text-slate-500 dark:text-[#8896AA]">
                {t.task.roleLabel}
              </span>
              <span className="font-medium text-slate-900 dark:text-[#EEF2F6]">
                {task.role[lang]}
              </span>
            </div>
          </div>
          <div className="flex items-start gap-2.5 text-sm">
            <Clock
              className="mt-0.5 h-4 w-4 shrink-0 text-[#059669] dark:text-[#34D399]"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <div>
              <span className="block text-xs text-slate-500 dark:text-[#8896AA]">
                {t.task.durationLabel}
              </span>
              <span className="font-mono-tabular font-medium text-slate-900 dark:text-[#EEF2F6]">
                {task.durationMinutes} {t.task.minutes}
              </span>
            </div>
          </div>
          <div className="flex items-start gap-2.5 text-sm">
            <FlaskConical
              className="mt-0.5 h-4 w-4 shrink-0 text-[#059669] dark:text-[#34D399]"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <div>
              <span className="block text-xs text-slate-500 dark:text-[#8896AA]">
                {t.task.stackLabel}
              </span>
              <span className="font-medium text-slate-900 dark:text-[#EEF2F6]">
                {task.stack.join(' · ')}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Requirements + Hidden Tests */}
      <div className="bc-enter bc-delay-1 mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-900/[0.08] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/[0.09] dark:bg-[#111926] dark:shadow-none">
          <h2 className="text-[15px] font-medium text-slate-900 dark:text-[#EEF2F6]">
            {t.task.requirementsTitle}
          </h2>
          <ul className="mt-4 space-y-3">
            {task.requirements[lang].map((req, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700 dark:text-[#A3B1C2]"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#059669] dark:text-[#34D399]"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>{req}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-900/[0.08] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/[0.09] dark:bg-[#111926] dark:shadow-none">
          <h2 className="text-[15px] font-medium text-slate-900 dark:text-[#EEF2F6]">
            {t.task.hiddenTestsTitle}
          </h2>
          <ul className="mt-4 space-y-2">
            {task.hiddenTestsPreview[lang].map((item, idx) => (
              <li
                key={idx}
                className="flex items-center gap-3 rounded-xl border border-slate-900/[0.06] bg-slate-50 px-3 py-2.5 text-sm text-slate-700 dark:border-white/[0.06] dark:bg-[#0E1520] dark:text-[#A3B1C2]"
              >
                <span className="font-mono-tabular flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-emerald-100 text-[11px] font-medium text-[#065F46] dark:bg-emerald-500/15 dark:text-emerald-300">
                  {idx + 1}
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Offline Guarantee + Launch CTA */}
      <div className="bc-enter bc-delay-2 mt-6 flex flex-col items-start justify-between gap-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-5 sm:flex-row sm:items-center dark:border-emerald-500/20 dark:bg-emerald-500/[0.07]">
        <p className="flex items-start gap-2.5 text-sm text-emerald-950 dark:text-emerald-100">
          <Database
            className="mt-0.5 h-4 w-4 shrink-0 text-[#065F46] dark:text-[#34D399]"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span>{t.task.offlineNote}</span>
        </p>
        <Link
          to="/candidate/workspace"
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#064E3B] px-5 text-sm font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#052E16] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064E3B]/40 dark:bg-[#10B981] dark:text-[#042F2E] dark:hover:bg-[#34D399]"
        >
          <span>{t.task.openWorkspace}</span>
          <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
