import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, CheckCircle2, Database, Layers, FlaskConical } from 'lucide-react';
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
      try { await set(`beyondcampus:brief:${data.id}`, data); if (active) setCached(true); } catch { /* ignore */ }
    });
    return () => { active = false; };
  }, []);

  if (!task) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
        <StepRail current="task" />
        <div className="lg-card h-48 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
      <StepRail current="task" />

      <section className="bc-enter lg-card rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#000000] bg-[#000000] px-2.5 py-0.5 text-[11px] font-medium text-[#e4e4e4] dark:border-[#e4e4e4] dark:bg-[#e4e4e4] dark:text-[#000000]">
              {task.difficulty[lang]}
            </span>
            {cached && (
              <span className="lg-well inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] text-[#464646] dark:text-[#a7a7a7]">
                <Database className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                {t.task.cachedBadge}
              </span>
            )}
          </div>
          <span className="font-mono-tabular text-[11px] text-[#575757] dark:text-[#7a7a7a]">{task.id}</span>
        </div>

        <h1 className="font-display mt-4 text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">{task.title[lang]}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#464646] dark:text-[#a7a7a7]">{task.summary[lang]}</p>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[#bcbcbc] pt-5 sm:grid-cols-3 dark:border-[#232323]">
          <div className="flex items-start gap-2.5 text-sm">
            <Layers className="mt-0.5 h-4 w-4 shrink-0 text-[#575757] dark:text-[#7a7a7a]" strokeWidth={1.5} aria-hidden="true" />
            <div><span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">{t.task.roleLabel}</span><span className="font-medium text-[#000000] dark:text-[#e4e4e4]">{task.role[lang]}</span></div>
          </div>
          <div className="flex items-start gap-2.5 text-sm">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#575757] dark:text-[#7a7a7a]" strokeWidth={1.5} aria-hidden="true" />
            <div><span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">{t.task.durationLabel}</span><span className="font-mono-tabular font-medium text-[#000000] dark:text-[#e4e4e4]">{task.durationMinutes} {t.task.minutes}</span></div>
          </div>
          <div className="flex items-start gap-2.5 text-sm">
            <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-[#575757] dark:text-[#7a7a7a]" strokeWidth={1.5} aria-hidden="true" />
            <div><span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">{t.task.stackLabel}</span><span className="font-medium text-[#000000] dark:text-[#e4e4e4]">{task.stack.join(' · ')}</span></div>
          </div>
        </div>
      </section>

      <div className="bc-enter bc-delay-1 mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="lg-card rounded-xl p-5">
          <h2 className="font-display text-[14px] font-semibold text-[#000000] dark:text-[#e4e4e4]">{t.task.requirementsTitle}</h2>
          <ul className="mt-4 space-y-3">
            {task.requirements[lang].map((req, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#464646] dark:text-[#a7a7a7]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#000000] dark:text-[#e4e4e4]" strokeWidth={1.5} aria-hidden="true" />
                <span>{req}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="lg-card rounded-xl p-5">
          <h2 className="font-display text-[14px] font-semibold text-[#000000] dark:text-[#e4e4e4]">{t.task.hiddenTestsTitle}</h2>
          <ul className="mt-4 space-y-2">
            {task.hiddenTestsPreview[lang].map((item, idx) => (
              <li key={idx} className="lg-well flex items-center gap-3 rounded-lg px-3 py-2 text-[13px]">
                <span className="font-mono-tabular flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[#a5a5a5] bg-[#ffffff] text-[11px] font-semibold text-[#000000] dark:border-[#343434] dark:bg-[#1d1d1d] dark:text-[#e4e4e4]">{idx + 1}</span>
                <span className="text-[#464646] dark:text-[#a7a7a7]">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="bc-enter bc-delay-2 lg-card mt-4 flex flex-col items-start justify-between gap-4 rounded-xl p-5 sm:flex-row sm:items-center">
        <p className="flex items-start gap-2.5 text-[13px] text-[#464646] dark:text-[#a7a7a7]">
          <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#000000] dark:text-[#e4e4e4]" strokeWidth={1.5} aria-hidden="true" />
          <span>{t.task.offlineNote}</span>
        </p>
        <Link to="/candidate/workspace" className="lg-pill-primary inline-flex h-9 shrink-0 items-center gap-1.5 px-5 text-xs font-semibold">
          <span>{t.task.openWorkspace}</span>
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
