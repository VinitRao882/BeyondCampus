import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Clock, CheckCircle2, Database, Layers, FlaskConical } from 'lucide-react';
import { set } from 'idb-keyval';
import { useI18n } from '../../hooks/useI18n';
import { fetchTaskBrief, fetchTasks } from '../../services/api';
import StepRail from '../../components/StepRail';

const ACTIVE_TASK_KEY = 'beyondcampus:activeTaskId';
const pickText = (field, lang) => (typeof field === 'string' ? field : field?.[lang] || field?.en || '');
const pickList = (field, lang) => (Array.isArray(field) ? field : field?.[lang] || field?.en || []);

export default function TaskBrief() {
  const { lang, t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tasks, setTasks] = useState([]);
  const [selectedId, setSelectedId] = useState(() => {
    const fromQuery = searchParams.get('task');
    if (fromQuery) return fromQuery;
    try { return localStorage.getItem(ACTIVE_TASK_KEY) || 'task-fastapi-001'; } catch { return 'task-fastapi-001'; }
  });
  const [task, setTask] = useState(null);
  const [cached, setCached] = useState(false);

  useEffect(() => {
    let active = true;
    fetchTasks().then((list) => {
      if (active && Array.isArray(list)) setTasks(list);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    try { localStorage.setItem(ACTIVE_TASK_KEY, selectedId); } catch { /* ignore */ }
    fetchTaskBrief(selectedId).then(async (data) => {
      if (!active) return;
      setTask(data);
      try { await set(`beyondcampus:brief:${data.id}`, data); if (active) setCached(true); } catch { /* ignore */ }
    });
    return () => { active = false; };
  }, [selectedId]);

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

      {tasks.length > 1 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {tasks.map((item) => {
            const active = item.id === selectedId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedId(item.id);
                  setSearchParams({ task: item.id });
                }}
                className={`inline-flex h-8 items-center gap-2 px-3.5 text-xs font-semibold ${active ? 'lg-pill-primary' : 'lg-pill'}`}
              >
                <span>{pickText(item.title, lang)}</span>
              </button>
            );
          })}
        </div>
      )}

      <section className="bc-enter lg-card rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f39f7e] bg-[#fbdfd4] px-2.5 py-0.5 text-[11px] font-semibold text-[#97350e] dark:border-[#97350e] dark:bg-[#321205] dark:text-[#f7bfa9]">
              {pickText(task.difficulty, lang)}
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

        <h1 className="font-display mt-4 text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">{pickText(task.title, lang)}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#464646] dark:text-[#a7a7a7]">{pickText(task.summary, lang)}</p>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[#e0dcd4] pt-5 sm:grid-cols-3 dark:border-[#34312e]">
          <div className="flex items-start gap-2.5 text-sm">
            <Layers className="mt-0.5 h-4 w-4 shrink-0 text-[#575757] dark:text-[#7a7a7a]" strokeWidth={1.5} aria-hidden="true" />
            <div><span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">{t.task.roleLabel}</span><span className="font-medium text-[#000000] dark:text-[#e4e4e4]">{pickText(task.role, lang)}</span></div>
          </div>
          <div className="flex items-start gap-2.5 text-sm">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#575757] dark:text-[#7a7a7a]" strokeWidth={1.5} aria-hidden="true" />
            <div><span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">{t.task.durationLabel}</span><span className="font-mono-tabular font-medium text-[#000000] dark:text-[#e4e4e4]">{task.durationMinutes} {t.task.minutes}</span></div>
          </div>
          <div className="flex items-start gap-2.5 text-sm">
            <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-[#575757] dark:text-[#7a7a7a]" strokeWidth={1.5} aria-hidden="true" />
            <div><span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">{t.task.stackLabel}</span><span className="font-medium text-[#000000] dark:text-[#e4e4e4]">{(task.stack || []).join(' · ')}</span></div>
          </div>
        </div>
      </section>

      <div className="bc-enter bc-delay-1 mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="lg-card rounded-xl p-5">
          <h2 className="font-display text-[14px] font-semibold text-[#000000] dark:text-[#e4e4e4]">{t.task.requirementsTitle}</h2>
          <ul className="mt-4 space-y-3">
            {pickList(task.requirements, lang).map((req, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#464646] dark:text-[#a7a7a7]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#eb5e28]" strokeWidth={1.5} aria-hidden="true" />
                <span>{req}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="lg-card rounded-xl p-5">
          <h2 className="font-display text-[14px] font-semibold text-[#000000] dark:text-[#e4e4e4]">{t.task.hiddenTestsTitle}</h2>
          <ul className="mt-4 space-y-2">
            {pickList(task.hiddenTestsPreview, lang).map((item, idx) => (
              <li key={idx} className="lg-well flex items-center gap-3 rounded-lg px-3 py-2 text-[13px]">
                <span className="font-mono-tabular flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[#d6d0c6] bg-[#fffefc] text-[11px] font-semibold text-[#252422] dark:border-[#403d39] dark:bg-[#252422] dark:text-[#fffcf2]">{idx + 1}</span>
                <span className="text-[#464646] dark:text-[#a7a7a7]">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="bc-enter bc-delay-2 lg-card mt-4 flex flex-col items-start justify-between gap-4 rounded-xl p-5 sm:flex-row sm:items-center">
        <p className="flex items-start gap-2.5 text-[13px] text-[#464646] dark:text-[#a7a7a7]">
          <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#eb5e28]" strokeWidth={1.5} aria-hidden="true" />
          <span>{t.task.offlineNote}</span>
        </p>
        <Link to={`/candidate/workspace?task=${encodeURIComponent(task.id)}`} className="lg-pill-primary inline-flex h-9 shrink-0 items-center gap-1.5 px-5 text-xs font-semibold">
          <span>{t.task.openWorkspace}</span>
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
