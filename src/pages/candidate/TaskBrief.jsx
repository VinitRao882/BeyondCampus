import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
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
      <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
        <StepRail current="task" />
        <div className="h-48 rounded-xl border border-[#E4E4E7] bg-white dark:border-[#222226] dark:bg-[#141417]" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
      <StepRail current="task" />

      <section className="bc-enter rounded-xl border border-[#E4E4E7] bg-white p-6 dark:border-[#222226] dark:bg-[#141417]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#059669]/25 bg-[#059669]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#047857] dark:border-[#10B981]/25 dark:bg-[#10B981]/10 dark:text-[#34D399]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#059669] dark:bg-[#10B981]" aria-hidden="true" />
              {task.difficulty[lang]}
            </span>
            {cached && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-[#F6F6F7] px-2.5 py-0.5 text-[11px] text-[#64748B] dark:border-[#222226] dark:bg-[#1A1A1F] dark:text-[#8A8A93]">
                <Database className="h-3 w-3 text-[#059669] dark:text-[#10B981]" strokeWidth={1.5} aria-hidden="true" />
                {t.task.cachedBadge}
              </span>
            )}
          </div>
          <span className="font-mono-tabular text-[11px] text-[#64748B] dark:text-[#8A8A93]">
            {task.id}
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-medium tracking-[-0.02em] text-[#18181B] dark:text-[#F4F4F5]">
          {task.title[lang]}
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#64748B] dark:text-[#8A8A93]">
          {task.summary[lang]}
        </p>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[#E4E4E7] pt-5 sm:grid-cols-3 dark:border-[#222226]">
          <div className="flex items-start gap-2.5 text-sm">
            <Layers className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B] dark:text-[#8A8A93]" strokeWidth={1.5} aria-hidden="true" />
            <div>
              <span className="block text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                {t.task.roleLabel}
              </span>
              <span className="font-medium text-[#18181B] dark:text-[#F4F4F5]">
                {task.role[lang]}
              </span>
            </div>
          </div>
          <div className="flex items-start gap-2.5 text-sm">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B] dark:text-[#8A8A93]" strokeWidth={1.5} aria-hidden="true" />
            <div>
              <span className="block text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                {t.task.durationLabel}
              </span>
              <span className="font-mono-tabular font-medium text-[#18181B] dark:text-[#F4F4F5]">
                {task.durationMinutes} {t.task.minutes}
              </span>
            </div>
          </div>
          <div className="flex items-start gap-2.5 text-sm">
            <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B] dark:text-[#8A8A93]" strokeWidth={1.5} aria-hidden="true" />
            <div>
              <span className="block text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                {t.task.stackLabel}
              </span>
              <span className="font-medium text-[#18181B] dark:text-[#F4F4F5]">
                {task.stack.join(' · ')}
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="bc-enter bc-delay-1 mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-[#E4E4E7] bg-white p-5 dark:border-[#222226] dark:bg-[#141417]">
          <h2 className="text-[13px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
            {t.task.requirementsTitle}
          </h2>
          <ul className="mt-4 space-y-3">
            {task.requirements[lang].map((req, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#64748B] dark:text-[#8A8A93]"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#059669] dark:text-[#10B981]"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>{req}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-[#E4E4E7] bg-white p-5 dark:border-[#222226] dark:bg-[#141417]">
          <h2 className="text-[13px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
            {t.task.hiddenTestsTitle}
          </h2>
          <ul className="mt-4 space-y-2">
            {task.hiddenTestsPreview[lang].map((item, idx) => (
              <li
                key={idx}
                className="flex items-center gap-3 rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] px-3 py-2 text-[13px] text-[#18181B] dark:border-[#222226] dark:bg-[#111113] dark:text-[#F4F4F5]"
              >
                <span className="font-mono-tabular flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[#E4E4E7] bg-white text-[11px] font-medium text-[#059669] dark:border-[#26262C] dark:bg-[#141417] dark:text-[#10B981]">
                  {idx + 1}
                </span>
                <span className="text-[#64748B] dark:text-[#8A8A93]">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="bc-enter bc-delay-2 mt-4 flex flex-col items-start justify-between gap-4 rounded-xl border border-[#E4E4E7] bg-white p-5 sm:flex-row sm:items-center dark:border-[#222226] dark:bg-[#141417]">
        <p className="flex items-start gap-2.5 text-[13px] text-[#64748B] dark:text-[#8A8A93]">
          <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#059669] dark:text-[#10B981]" strokeWidth={1.5} aria-hidden="true" />
          <span>{t.task.offlineNote}</span>
        </p>
        <Link
          to="/candidate/workspace"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#18181B] px-5 text-xs font-medium text-white transition-colors hover:bg-[#27272A] dark:bg-[#F4F4F5] dark:text-[#0A0A0B] dark:hover:bg-white"
        >
          <span>{t.task.openWorkspace}</span>
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
