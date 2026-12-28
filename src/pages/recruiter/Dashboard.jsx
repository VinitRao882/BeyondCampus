import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Lock,
  Bell,
  EyeOff,
  ArrowRight,
  Calendar,
  SlidersHorizontal,
  ShieldCheck,
  Plus,
  X,
} from 'lucide-react';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import { createTaskApi } from '../../services/api';
import EvidenceBadge from '../../components/EvidenceBadge';
import ScoreRing from '../../components/ScoreRing';
import CurveChart from '../../components/CurveChart';

function MiniRing({ value = 0, max = 100, tone = 'emerald' }) {
  const r = 6.5;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  const strokeClass =
    tone === 'emerald'
      ? 'stroke-[#eb5e28]'
      : tone === 'sky'
      ? 'stroke-[#6a655e] dark:stroke-[#ccc5b9]'
      : 'stroke-[#ab9f8b] dark:stroke-[#928c84]';

  return (
    <svg width="16" height="16" viewBox="0 0 16 16" className="-rotate-90 shrink-0" aria-hidden="true">
      <circle cx="8" cy="8" r={r} fill="none" strokeWidth="2" className="stroke-[#e0dcd4] dark:stroke-[#34312e]" />
      <circle cx="8" cy="8" r={r} fill="none" strokeWidth="2" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} className={strokeClass} />
    </svg>
  );
}

export default function Dashboard() {
  const { candidates, shortlistCutoff: cutoff, setShortlistCutoff, scoresLocked } = useBeyondCampus();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [taskSaving, setTaskSaving] = useState(false);
  const [taskStatus, setTaskStatus] = useState({ type: '', text: '' });
  const [taskForm, setTaskForm] = useState({
    id: '',
    role: 'Backend Developer Intern',
    title: '',
    durationMinutes: 25,
    stack: 'Python 3.11, FastAPI',
    summary: '',
    requirements: '',
    starterCode: 'def solve(data):\n    return data\n',
  });
  const searchRef = useRef(null);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (taskSaving) return;
    setTaskStatus({ type: '', text: '' });
    setTaskSaving(true);
    try {
      const cleanId =
        taskForm.id.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-') ||
        `task-${Date.now().toString(36)}`;
      await createTaskApi({
        id: cleanId,
        role: taskForm.role.trim() || 'Backend Intern',
        title: taskForm.title.trim(),
        durationMinutes: Number(taskForm.durationMinutes) || 25,
        difficulty: 'Day-One Practical',
        stack: taskForm.stack.split(',').map((s) => s.trim()).filter(Boolean),
        summary: taskForm.summary.trim(),
        requirements: taskForm.requirements.split('\n').map((s) => s.trim()).filter(Boolean),
        hiddenTestsPreview: ['Automated validation harness'],
        starterCode: taskForm.starterCode,
        solutionHint: '',
      });
      setTaskStatus({ type: 'ok', text: `Task "${cleanId}" created and saved.` });
      setShowCreateTask(false);
      setTaskForm((prev) => ({ ...prev, id: '', title: '', summary: '', requirements: '' }));
    } catch (err) {
      setTaskStatus({ type: 'err', text: err.message || 'Could not create task.' });
    } finally {
      setTaskSaving(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filtered = useMemo(() => {
    return candidates
      .filter((c) => {
        if (filter === 'shortlisted') return c.shortlisted;
        if (filter === 'verified') return c.evidenceStatus === 'verified';
        if (filter === 'cleared') return c.evidenceStatus === 'cleared';
        return true;
      })
      .filter((c) => {
        const q = query.trim().toLowerCase();
        if (!q) return true;
        return c.id.toLowerCase().includes(q) || c.label.toLowerCase().includes(q) || c.defenseRating.toLowerCase().includes(q);
      })
      .sort((a, b) => a.blindRank - b.blindRank);
  }, [candidates, filter, query]);

  const testsSum = candidates.reduce((acc, c) => acc + c.testsPassed, 0);
  const testsCap = candidates.reduce((acc, c) => acc + c.testsTotal, 0) || 15;
  const avgScore = candidates.length ? Math.round(candidates.reduce((acc, c) => acc + c.rubricScore, 0) / candidates.length) : 0;
  const shortlistedCount = candidates.filter((c) => c.shortlisted).length;
  const clearedCount = candidates.filter((c) => c.evidenceStatus === 'cleared').length;

  const usageRows = [
    { label: 'Hidden Tests Passed', value: `${testsSum} / ${testsCap}`, current: testsSum, max: testsCap, tone: 'emerald' },
    { label: 'Avg Rubric Score', value: `${avgScore} / 100`, current: avgScore, max: 100, tone: 'neutral' },
    { label: 'Shortlisted Blindly', value: `${shortlistedCount} / ${candidates.length || 3}`, current: shortlistedCount, max: candidates.length || 3, tone: 'sky' },
  ];

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#575757] dark:text-[#7a7a7a]" strokeWidth={1.6} aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Candidates..."
            aria-label="Search candidates"
            className="lg-input h-10 w-full rounded-lg pl-10 pr-10 text-sm text-[#252422] placeholder:text-[#928c84] focus:border-[#eb5e28] focus:outline-none dark:text-[#fffcf2] dark:placeholder:text-[#807d76] dark:focus:border-[#ef7f53]"
          />
          <kbd className="font-mono-tabular pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-[#d6d0c6] px-1.5 py-0.5 text-[11px] text-[#6a655e] sm:inline-block dark:border-[#403d39] dark:text-[#928c84]">
            /
          </kbd>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="lg-group inline-flex h-10 items-center p-1">
            {['all', 'shortlisted', 'verified', 'cleared'].map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setFilter(opt)}
                className={`h-full rounded-full px-3 text-xs font-medium capitalize transition-colors ${
                  filter === opt ? 'bg-[#eb5e28] text-[#fffcf2]' : 'text-[#6a655e] hover:text-[#252422] dark:text-[#aba8a4] dark:hover:text-[#fffcf2]'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          <button type="button" onClick={() => { setTaskStatus({ type: '', text: '' }); setShowCreateTask(true); }} className="lg-pill-primary inline-flex h-10 items-center gap-1.5 px-4 text-xs font-semibold whitespace-nowrap">
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Create Task</span>
          </button>

          <Link to="/recruiter/comparison" className="lg-pill inline-flex h-10 items-center gap-2 px-4 text-xs font-medium whitespace-nowrap">
            <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            <span>3-Candidate Demo</span>
          </Link>
        </div>
      </div>

      {taskStatus.text && (
        <div role={taskStatus.type === 'err' ? 'alert' : 'status'} className={`mt-4 rounded-xl border px-4 py-2.5 text-xs font-medium ${
          taskStatus.type === 'err'
            ? 'border-[#ca4713] bg-[#fbdfd4]/70 text-[#652309] dark:border-[#ef7f53] dark:bg-[#321205] dark:text-[#f7bfa9]'
            : 'border-[#e0dcd4] bg-[#f5f3f1] text-[#252422] dark:border-[#403d39] dark:bg-[#161615] dark:text-[#fffcf2]'
        }`}>
          {taskStatus.text}
        </div>
      )}

      <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="space-y-6 lg:col-span-4">
          <div>
            <h2 className="font-display mb-2.5 text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">Metrics</h2>
            <div className="lg-card overflow-hidden rounded-xl">
              <div className="flex items-center justify-between gap-2 border-b border-[#e0dcd4] px-4 py-3 dark:border-[#34312e]">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#464646] dark:text-[#8f8f8f]">
                  <Calendar className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  Current Cohort
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-[11px] font-medium text-[#343434] dark:text-[#a7a7a7]">Cutoff {cutoff}</span>
                  <Link to="/recruiter/reveal" className="lg-pill-dark inline-flex h-7 items-center px-3 text-[11px] font-semibold">Reveal</Link>
                </div>
              </div>
              <div className="divide-y divide-[#e0dcd4] dark:divide-[#34312e]">
                {usageRows.map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-3 px-4 py-3.5 text-[13px]">
                    <span className="flex items-center gap-2.5 text-[#343434] dark:text-[#a7a7a7]">
                      <MiniRing value={row.current} max={row.max} tone={row.tone} />
                      <span>{row.label}</span>
                    </span>
                    <span className="font-mono-tabular text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">{row.value}</span>
                  </div>
                ))}
                <div className="px-4 py-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="cutoff-slider" className="font-medium text-[#343434] dark:text-[#a7a7a7]">Shortlist Cutoff</label>
                    <span className="font-mono-tabular font-semibold text-[#000000] dark:text-[#e4e4e4]">{cutoff}/100 {scoresLocked ? '(Locked)' : ''}</span>
                  </div>
                  <input
                    id="cutoff-slider"
                    type="range"
                    min={40}
                    max={95}
                    value={cutoff}
                    disabled={scoresLocked}
                    onChange={(e) => setShortlistCutoff(Number(e.target.value))}
                    className="mt-2 w-full accent-[#eb5e28] disabled:opacity-45"
                  />
                </div>
              </div>
            </div>
          </div>

          <div>
            <h2 className="font-display mb-2.5 text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">Alerts</h2>
            <div className="lg-card flex flex-col items-center rounded-xl px-5 py-7 text-center">
              <span className="lg-well inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#464646] dark:text-[#a7a7a7]">
                <Bell className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </span>
              <p className="mt-3 max-w-[240px] text-[13px] leading-relaxed text-[#464646] dark:text-[#7a7a7a]">
                {clearedCount > 0 ? `${clearedCount} paste burst flag cleared after live defense review.` : 'No unresolved paste or tab-focus anomalies in this cohort.'}
              </p>
              <Link to="/reviewer/console" className="lg-pill mt-4 inline-flex h-8 items-center px-4 text-xs font-medium">Open Reviewer Console</Link>
            </div>
          </div>

          <div>
            <h2 className="font-display mb-2.5 text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">Identity Vault</h2>
            <div className="lg-card flex flex-col items-center rounded-xl px-5 py-7 text-center">
              <span className="lg-well inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#464646] dark:text-[#a7a7a7]">
                <EyeOff className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </span>
              <p className="mt-3 max-w-[240px] text-[13px] leading-relaxed text-[#464646] dark:text-[#7a7a7a]">
                Real names, college names, and CGPA stay sealed until Reveal Gate confirmation.
              </p>
              <Link to="/recruiter/reveal" className="lg-pill mt-4 inline-flex h-8 items-center gap-1.5 px-4 text-xs font-medium">
                <Lock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Inspect Reveal Gate</span>
              </Link>
            </div>
          </div>
        </aside>

        <section className="space-y-6 lg:col-span-8">
          <div>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h1 className="font-display text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">Blind Shortlist</h1>
              <span className="font-mono-tabular text-xs text-[#575757] dark:text-[#7a7a7a]">{filtered.length} of {candidates.length} candidates</span>
            </div>

            <div className="space-y-3">
              {filtered.map((c) => {
                const isTop = c.shortlisted;
                const ringTone = c.shortlisted ? 'emerald' : c.evidenceStatus === 'cleared' ? 'sky' : 'rose';
                return (
                  <article key={c.id} className="lg-card rounded-xl p-5 transition-colors duration-150">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex min-w-0 items-start gap-3.5">
                        <span className={`font-mono-tabular inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold ${
                          isTop ? 'border-[#eb5e28] bg-[#eb5e28] text-[#fffcf2]' : 'border-[#d6d0c6] bg-[#f5f3f1] text-[#403d39] dark:border-[#403d39] dark:bg-[#161615] dark:text-[#ccc5b9]'
                        }`}>
                          #{c.blindRank}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-display text-[15px] font-semibold tracking-[-0.01em] text-[#000000] dark:text-[#e4e4e4]">{c.id}</h2>
                            <span className="text-xs text-[#575757] dark:text-[#7a7a7a]">{c.label}</span>
                            <EvidenceBadge status={c.evidenceStatus} />
                          </div>
                          <p className="mt-1 text-[13px] text-[#464646] dark:text-[#8f8f8f]">{c.defenseRating} · {c.testsPassed}/{c.testsTotal} hidden tests passed</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <span className="font-mono-tabular block text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">{c.blindShortlist}</span>
                          <span className="font-mono-tabular block text-[11px] text-[#575757] dark:text-[#7a7a7a]">Paste max {c.telemetry.maxPasteLength}c</span>
                        </div>
                        <ScoreRing score={c.rubricScore} max={100} size={44} strokeWidth={4} tone={ringTone} />
                      </div>
                    </div>

                    {isTop ? (
                      <Link to="/recruiter/comparison" className="lg-pill-dark mt-4 flex h-9 w-full items-center justify-center gap-2 text-xs font-semibold">
                        <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>Compare Against Résumé Baseline</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    ) : (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#e0dcd4] pt-3 text-xs text-[#6a655e] dark:border-[#34312e] dark:text-[#928c84]">
                        <span className="max-w-md truncate">{c.reviewerDecision.note}</span>
                        <Link to="/reviewer/console" className="font-semibold text-[#eb5e28] hover:underline dark:text-[#ef7f53]">Audit</Link>
                      </div>
                    )}
                  </article>
                );
              })}

              {filtered.length === 0 && (
                <div className="lg-card rounded-xl px-6 py-10 text-center text-sm text-[#575757] dark:text-[#7a7a7a]">No candidates match your search filter.</div>
              )}
            </div>
          </div>

          <div className="lg-card rounded-xl p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">Score Trajectories</h2>
                <p className="mt-0.5 text-xs text-[#575757] dark:text-[#7a7a7a]">Evaluation stage progression vs. blind shortlist cutoff ({cutoff})</p>
              </div>
              <span className="font-mono-tabular text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">+48 pts vs résumé #1</span>
            </div>
            <div className="lg-well rounded-lg p-4">
              <CurveChart />
            </div>
          </div>
        </section>
      </div>

      {showCreateTask && (
        <div role="dialog" aria-modal="true" aria-labelledby="create-task-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="lg-card w-full max-w-lg rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-[#e0dcd4] pb-3 dark:border-[#34312e]">
              <h2 id="create-task-title" className="font-display text-lg font-semibold text-[#000000] dark:text-[#e4e4e4]">Create Practical Task</h2>
              <button type="button" onClick={() => setShowCreateTask(false)} aria-label="Close" className="lg-pill inline-flex h-8 w-8 items-center justify-center">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateTask} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">Task ID (slug)</label>
                  <input required value={taskForm.id} onChange={(e) => setTaskForm((p) => ({ ...p, id: e.target.value }))} placeholder="task-cache-004" className="lg-input mt-1 h-9 w-full rounded-lg px-3 text-xs" />
                </div>
                <div>
                  <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">Duration (mins)</label>
                  <input type="number" min={5} max={180} value={taskForm.durationMinutes} onChange={(e) => setTaskForm((p) => ({ ...p, durationMinutes: e.target.value }))} className="lg-input mt-1 h-9 w-full rounded-lg px-3 text-xs" />
                </div>
              </div>
              <div>
                <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">Task title</label>
                <input required minLength={3} value={taskForm.title} onChange={(e) => setTaskForm((p) => ({ ...p, title: e.target.value }))} placeholder="Implement LRU Cache Eviction" className="lg-input mt-1 h-9 w-full rounded-lg px-3 text-xs" />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">Role</label>
                  <input required value={taskForm.role} onChange={(e) => setTaskForm((p) => ({ ...p, role: e.target.value }))} className="lg-input mt-1 h-9 w-full rounded-lg px-3 text-xs" />
                </div>
                <div>
                  <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">Skills (comma-separated)</label>
                  <input value={taskForm.stack} onChange={(e) => setTaskForm((p) => ({ ...p, stack: e.target.value }))} className="lg-input mt-1 h-9 w-full rounded-lg px-3 text-xs" />
                </div>
              </div>
              <div>
                <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">Problem summary</label>
                <textarea required minLength={10} rows={2} value={taskForm.summary} onChange={(e) => setTaskForm((p) => ({ ...p, summary: e.target.value }))} placeholder="Describe requirements and edge cases..." className="lg-input mt-1 w-full rounded-lg p-2.5 text-xs" />
              </div>
              <div>
                <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">Starter code</label>
                <textarea required rows={3} value={taskForm.starterCode} onChange={(e) => setTaskForm((p) => ({ ...p, starterCode: e.target.value }))} className="code-editor lg-input mt-1 w-full rounded-lg p-2.5 text-[11px]" />
              </div>
              {taskStatus.type === 'err' && <p role="alert" className="text-red-600">{taskStatus.text}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowCreateTask(false)} className="lg-pill h-9 px-4 text-xs font-medium">Cancel</button>
                <button type="submit" disabled={taskSaving} className="lg-pill-primary h-9 px-4 text-xs font-semibold disabled:opacity-60">{taskSaving ? 'Saving...' : 'Save Task'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
