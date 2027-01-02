import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Clock, CheckCircle2, Database, ExternalLink, Layers, FlaskConical, MapPin, Sparkles, UserPlus } from 'lucide-react';
import { set } from 'idb-keyval';
import { useI18n } from '../../hooks/useI18n';
import { useAuth } from '../../context/AuthContext';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import { listTasks, fetchTaskBrief, fetchCandidateProfileApi } from '../../services/api';
import { isApplicationRequired, applicationRequiredMessage } from '../../services/jobPipeline';
import { computeSkillMatches } from '../../services/skillMatch';
import StepRail from '../../components/StepRail';
import { TaskBriefSkeleton } from '../../components/Skeleton';

export default function TaskBrief() {
  const { lang, t } = useI18n();
  const { session } = useAuth();
  const { liveSession, selectTask, roundReady, scoresLocked } = useBeyondCampus();
  const taskId = liveSession.taskId || liveSession.testReport?.taskId || "task-fastapi-001";
  const [catalog, setCatalog] = useState([]);
  const [error, setError] = useState("");
  const [applicationRequired, setApplicationRequired] = useState(false);
  const [task, setTask] = useState(null);
  const [cached, setCached] = useState(false);
  const [profileMissing, setProfileMissing] = useState(false);
  const [candidateSkills, setCandidateSkills] = useState([]);

  useEffect(() => {
    const key = session?.userId || session?.email || session?.id || 'local';
    fetchCandidateProfileApi(key)
      .then((prof) => {
        setProfileMissing(!prof?.fullName?.trim() || !prof?.college?.trim());
        setCandidateSkills(Array.isArray(prof?.skills) ? prof.skills : []);
      })
      .catch(() => {});
  }, [session?.userId, session?.email, session?.id]);

  useEffect(() => {
    let active = true;
    setTask(null);
    setError("");
    setApplicationRequired(false);
    listTasks().then(data => { if (active) setCatalog(data); }).catch(() => {});
    fetchTaskBrief(taskId).then(async (data) => {
      if (!active) return;
      setTask(data);
      if (data.jobOnly) { setCached(false); return; }
      try { await set(`beyondcampus:brief:${data.id}`, data); if (active) setCached(true); } catch { /* ignore */ }
    }).catch(err => { if(active) { setApplicationRequired(isApplicationRequired(err)); setError(err.message); } });
    return () => { active = false; };
  }, [taskId]);

  if (!task) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
        <StepRail current="task" />
        {error ? (
          <p role="alert" className="lg-card rounded-xl p-4 text-sm text-[#97350e] dark:text-[#f7bfa9]">{applicationRequired ? <>{applicationRequiredMessage(lang)} <Link to="/candidate/dashboard" className="underline">{lang === "hi" ? "नौकरियाँ देखें" : "Go to job opportunities"}</Link></> : error}</p>
        ) : (
          <TaskBriefSkeleton label={lang === 'hi' ? 'टास्क ब्रीफ़ लोड हो रहा है…' : 'Loading task brief…'} />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
      <StepRail current="task" />
      {roundReady && scoresLocked && <div role="status" className="mb-4 lg-card rounded-xl p-3 text-sm">{lang === "hi" ? "इस मूल्यांकन की समीक्षा बंद है। अभ्यास कर सकते हैं या दूसरा मूल्यांकन चुन सकते हैं।" : "Review is closed for this assessment. You can practise here or choose another assessment."} <Link className="underline" to="/candidate/dashboard">{lang === "hi" ? "दूसरा मूल्यांकन" : "Choose another assessment"}</Link></div>}
      {profileMissing && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f39f7e] bg-[#fbdfd4]/45 px-4 py-3 text-xs dark:border-[#97350e] dark:bg-[#321205]/45">
          <span className="font-medium text-[#652309] dark:text-[#f7bfa9]">
            {lang === 'hi'
              ? 'अपनी गोपनीय उम्मीदवार प्रोफ़ाइल (नाम, कॉलेज, CGPA, कौशल) भरें। निमंत्रण स्वीकार करने तक पहचान गोपनीय रहेगी।'
              : 'Complete your Candidate Profile (name, college, CGPA, skills) — it stays sealed until you accept an interview invitation.'}
          </span>
          <Link to="/profile" className="lg-pill-primary inline-flex h-8 shrink-0 items-center gap-1.5 px-3.5 text-xs font-semibold">
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'hi' ? 'प्रोफ़ाइल भरें' : 'Complete Profile'}</span>
          </Link>
        </div>
      )}
      {catalog.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Link to="/candidate/dashboard" className="lg-pill inline-flex h-8 items-center gap-1.5 px-3.5 text-xs font-medium">
            <span>{lang === 'hi' ? '← सभी उपलब्ध मूल्यांकन' : '← All Available Assessments'}</span>
          </Link>
          {catalog.length > 1 && (
            <label className="flex items-center gap-2 text-xs font-medium text-[#575757] dark:text-[#8f8f8f]">
              <span>{lang === 'hi' ? 'टास्क बदलें:' : 'Switch task:'}</span>
              <select
                className="lg-input h-8 rounded-full px-3 text-xs font-medium text-[#252422] dark:text-[#fffcf2]"
                value={taskId}
                onChange={(e) => {
                  selectTask(e.target.value);
                }}
              >
                {(catalog.some(item=>item.id===task.id) ? catalog : [...catalog, task]).map((item) => (
                  <option key={item.id} value={item.id}>{item.title[lang] || item.title.en}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      <section className="bc-enter lg-card rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f39f7e] bg-[#fbdfd4] px-2.5 py-0.5 text-[11px] font-semibold text-[#97350e] dark:border-[#97350e] dark:bg-[#321205] dark:text-[#f7bfa9]">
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

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[#e0dcd4] pt-5 sm:grid-cols-3 dark:border-[#34312e]">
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

        {(() => {
          const rec = task.recruiterInfo || {};
          const skillMatch = computeSkillMatches(candidateSkills, task);
          if (!rec.companyName && skillMatch.score === 0) return null;
          return (
            <div className="lg-well mt-5 grid grid-cols-1 gap-4 rounded-xl p-4 sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="space-y-1 text-xs">
                {rec.companyName && (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">
                        <Building2 className="h-4 w-4 text-[#eb5e28]" aria-hidden="true" />
                        <span>{rec.companyName}</span>
                      </span>
                      {rec.industry && (
                        <span className="rounded-full border border-[#d6d0c6] bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-[#403d39] dark:border-[#34312e] dark:bg-[#1e1e1e] dark:text-[#ccc5b9]">
                          {rec.industry}
                        </span>
                      )}
                      {rec.companySize && (
                        <span className="text-[11px] text-[#575757] dark:text-[#8f8f8f]">{rec.companySize}</span>
                      )}
                    </div>
                    {rec.aboutCompany && (
                      <p className="text-[#464646] dark:text-[#a7a7a7]">{rec.aboutCompany}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-[11px] text-[#575757] dark:text-[#8f8f8f]">
                      {rec.recruiterName && (
                        <span>
                          {lang === 'hi' ? 'रिक्रूटर:' : 'Hiring Contact:'}{' '}
                          <strong className="font-medium text-[#252422] dark:text-[#fffcf2]">{rec.recruiterName}</strong>
                          {rec.recruiterTitle ? ` · ${rec.recruiterTitle}` : ''}
                        </span>
                      )}
                      {rec.city && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" aria-hidden="true" />
                          <span>{rec.city}</span>
                        </span>
                      )}
                      {typeof rec.website === 'string' && /^https?:\/\//i.test(rec.website) && (
                        <a href={rec.website} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-medium text-[#eb5e28] hover:underline dark:text-[#ef7f53]">
                          <span>{rec.website.replace(/^https?:\/\//, '')}</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </>
                )}
              </div>
              {skillMatch.score > 0 && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#16a34a]/40 bg-[#16a34a]/10 px-3 py-1.5 text-xs font-semibold text-[#15803d] dark:border-[#4ade80]/30 dark:text-[#86efac]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {lang === 'hi' ? 'कौशल मिलान:' : 'Skill Match:'} {skillMatch.matchedSkills.join(' · ')}
                  </span>
                </div>
              )}
            </div>
          );
        })()}
      </section>

      <div className="bc-enter bc-delay-1 mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="lg-card rounded-xl p-5">
          <h2 className="font-display text-[14px] font-semibold text-[#000000] dark:text-[#e4e4e4]">{t.task.requirementsTitle}</h2>
          <ul className="mt-4 space-y-3">
            {task.requirements[lang].map((req, idx) => (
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
            {task.hiddenTestsPreview[lang].map((item, idx) => (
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
        <Link to="/candidate/workspace" className="lg-pill-primary inline-flex h-9 shrink-0 items-center gap-1.5 px-5 text-xs font-semibold">
          <span>{t.task.openWorkspace}</span>
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
