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

export default function TaskBrief() {
  const { lang, t } = useI18n();
  const [task, setTask] = useState(null);
  const [cached, setCached] = useState(false);

  useEffect(() => {
    let active = true;
    fetchTaskBrief('task-fastapi-001').then(async (data) => {
      if (!active) return;
      setTask(data);
      // Cache task brief locally in IndexedDB for offline access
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
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{t.task.backHome}</span>
      </Link>

      {/* Task Header Card */}
      <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#065f46] ring-1 ring-emerald-200">
            {task.difficulty[lang]}
          </span>
          {cached && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
              <Database className="h-3.5 w-3.5 text-[#059669]" />
              {t.task.cachedBadge}
            </span>
          )}
        </div>

        <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {task.title[lang]}
        </h1>

        <p className="mt-3 text-base leading-relaxed text-slate-600">
          {task.summary[lang]}
        </p>

        {/* Metadata Bar */}
        <div className="mt-6 grid grid-cols-1 gap-3 border-t border-slate-100 pt-5 sm:grid-cols-3">
          <div className="flex items-center gap-2.5 text-sm">
            <Layers className="h-4 w-4 shrink-0 text-[#059669]" />
            <div>
              <span className="block text-xs text-slate-500">
                {t.task.roleLabel}
              </span>
              <span className="font-semibold text-slate-900">
                {task.role[lang]}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-sm">
            <Clock className="h-4 w-4 shrink-0 text-[#059669]" />
            <div>
              <span className="block text-xs text-slate-500">
                {t.task.durationLabel}
              </span>
              <span className="font-semibold text-slate-900">
                {task.durationMinutes} {t.task.minutes}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-sm">
            <FlaskConical className="h-4 w-4 shrink-0 text-[#059669]" />
            <div>
              <span className="block text-xs text-slate-500">
                {t.task.stackLabel}
              </span>
              <span className="font-semibold text-slate-900">
                {task.stack.join(' · ')}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Requirements + Hidden Tests */}
      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">
            {t.task.requirementsTitle}
          </h2>
          <ul className="mt-4 space-y-3">
            {task.requirements[lang].map((req, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-sm text-slate-700"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
                <span>{req}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">
            {t.task.hiddenTestsTitle}
          </h2>
          <ul className="mt-4 space-y-2.5">
            {task.hiddenTestsPreview[lang].map((item, idx) => (
              <li
                key={idx}
                className="flex items-center gap-2.5 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-sm text-slate-700"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-[#065f46]">
                  {idx + 1}
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Offline Guarantee + Launch CTA */}
      <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 sm:flex-row sm:items-center">
        <p className="flex items-start gap-2.5 text-sm text-emerald-950">
          <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#065f46]" />
          <span>{t.task.offlineNote}</span>
        </p>
        <Link
          to="/candidate/workspace"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#065f46] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#059669]"
        >
          <span>{t.task.openWorkspace}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
