import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  EyeOff,
  FileCode2,
  FlaskConical,
  Layers,
  MapPin,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import { useI18n } from '../../hooks/useI18n';
import { fetchCandidateProfileApi, listTasks } from '../../services/api';
import { assessmentForTask, isPublishedAssessment } from '../../services/workflowRules';
import { USE_MOCK_API } from '../../services/api';
import { computeSkillMatches } from '../../services/skillMatch';
import { formatCompactId } from '../../services/profileStorage';

const pickText = (field, lang) => (typeof field === 'string' ? field : field?.[lang] || field?.en || '');

export default function CandidateDashboard() {
  const { session } = useAuth();
  const { lang, t } = useI18n();
  const navigate = useNavigate();
  const { liveSession, taskSessions, selectTask, candidates, scoresLocked } = useBeyondCampus();
  const tr = (en, hi) => (lang === 'hi' ? hi : en);

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState(null);
  const [skillFilter, setSkillFilter] = useState('recommended');

  const profileKey = session?.userId || session?.email || session?.id || 'local';

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    listTasks()
      .then((list) => {
        if (active && Array.isArray(list)) setTasks(list);
      })
      .catch((err) => {
        if (active) setError(err.message || tr('Could not load available assessments.', 'उपलब्ध मूल्यांकन लोड नहीं हो सके।'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    fetchCandidateProfileApi(profileKey)
      .then((data) => {
        if (active) setProfile(data || {});
      })
      .catch(() => {
        if (active) setProfile({});
      });

    return () => {
      active = false;
    };
  }, [profileKey, lang]);

  const activeTaskId = liveSession.taskId || liveSession.testReport?.taskId || 'task-fastapi-001';
  const profileComplete = Boolean(profile?.fullName?.trim() && profile?.college?.trim());
  const candidateSkills = useMemo(() => (Array.isArray(profile?.skills) ? profile.skills : []), [profile?.skills]);

  const rankedTasks = useMemo(() => {
    const withMatches = tasks.map((item) => ({
      item,
      match: computeSkillMatches(candidateSkills, item),
    }));
    withMatches.sort((a, b) => b.match.score - a.match.score);
    return withMatches;
  }, [tasks, candidateSkills]);

  const matchedTaskCount = useMemo(
    () => rankedTasks.filter((entry) => entry.match.score > 0).length,
    [rankedTasks]
  );

  const visibleTasks = useMemo(() => {
    if (skillFilter === 'all') return rankedTasks;
    if (skillFilter === 'recommended') {
      return matchedTaskCount > 0 ? rankedTasks.filter((e) => e.match.score > 0) : rankedTasks;
    }
    return rankedTasks.filter(({ item }) =>
      computeSkillMatches([skillFilter], item).score > 0
    );
  }, [rankedTasks, skillFilter, matchedTaskCount]);

  const getTaskStatus = (id) => {
    const liveSessionForTask = assessmentForTask({liveSession, taskSessions}, id) || {};
    const own = candidates.find(c => c.id === liveSession.candidateId && c.taskId === id);
    if (isPublishedAssessment(liveSessionForTask, own, USE_MOCK_API) || (!own && id !== liveSession.taskId && liveSessionForTask.publishedToReview)) {
      return {
        label: own || USE_MOCK_API ? tr('Submitted to Review', 'समीक्षा के लिए सबमिट') : tr('Previously submitted · open to check', 'पहले सबमिट किया · जाँचें'),
        tone: 'border-[#f39f7e] bg-[#fbdfd4] text-[#97350e] dark:border-[#97350e] dark:bg-[#321205] dark:text-[#f7bfa9]',
        cta: t.shell.navItems.proof,
        target: '/candidate/proof-card',
      };
    }
    if (liveSessionForTask.proofToken && liveSessionForTask.proofClaims?.taskId === id) {
      return {
        label: scoresLocked ? tr('Scorecard ready · review closed', 'स्कोरकार्ड तैयार · समीक्षा बंद') : tr('Scorecard ready · not submitted', 'स्कोरकार्ड तैयार · अभी नहीं भेजा'),
        tone: 'border-[#f39f7e] bg-[#fbdfd4] text-[#97350e] dark:border-[#97350e] dark:bg-[#321205] dark:text-[#f7bfa9]',
        cta: scoresLocked ? t.shell.navItems.proof : t.shell.steps.submit,
        target: scoresLocked ? '/candidate/proof-card' : '/candidate/proof-card#review-submit',
      };
    }
    if (liveSessionForTask.testReport?.taskId === id) {
      return {
        label: tr(
          `Tests ${liveSessionForTask.testReport.passedCount}/${liveSessionForTask.testReport.totalCount} · Viva Pending`,
          `टेस्ट ${liveSessionForTask.testReport.passedCount}/${liveSessionForTask.testReport.totalCount} · वाइवा शेष`
        ),
        tone: 'border-[#ccc5b9] bg-[#eae8e3] text-[#403d39] dark:border-[#5c5852] dark:bg-[#272523] dark:text-[#dbd9d6]',
        cta: t.shell.navItems.viva,
        target: '/candidate/viva',
      };
    }
    return {
      label: tr('Available · Ready', 'उपलब्ध · तैयार'),
      tone: 'border-[#e0dcd4] bg-[#f5f3f1] text-[#403d39] dark:border-[#34312e] dark:bg-[#161615] dark:text-[#ccc5b9]',
      cta: t.shell.navItems.task,
      target: '/candidate/task',
    };
  };

  const handleOpenTask = (taskItem, targetRoute) => {
    if (taskItem.id !== activeTaskId) {
      selectTask(taskItem.id);
    }
    navigate(targetRoute);
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">
            {t.shell.navItems.candidateDashboard}
          </h1>
          <p className="mt-1 text-xs text-[#464646] dark:text-[#8f8f8f]">
            {tr(
              'Choose an assessment below. Read the task, write code, explain it, then submit your scorecard for review.',
              'नीचे मूल्यांकन चुनें। टास्क पढ़ें, कोड लिखें, समझाएँ और स्कोरकार्ड समीक्षा के लिए भेजें।'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span title={session?.id || 'BC-104'} className="lg-well font-mono-tabular inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-[#252422] dark:text-[#fffcf2]">
            <EyeOff className="h-3.5 w-3.5 text-[#eb5e28]" aria-hidden="true" />
            <span>{formatCompactId(session?.id || 'BC-104')}</span>
          </span>
          <Link to="/profile" className="lg-pill inline-flex h-8 items-center gap-1.5 px-3.5 text-xs font-medium">
            {profileComplete ? <UserCheck className="h-3.5 w-3.5 text-[#eb5e28]" aria-hidden="true" /> : <UserPlus className="h-3.5 w-3.5 text-[#eb5e28]" aria-hidden="true" />}
            <span>{profileComplete ? tr('My Profile', 'मेरी प्रोफ़ाइल') : tr('Complete Profile', 'प्रोफ़ाइल भरें')}</span>
          </Link>
        </div>
      </div>

      {scoresLocked && <p role="status" className="lg-card mt-4 rounded-xl p-3 text-sm">{tr('Recruitment review is closed for the current shared round. You can still complete coding and earn credentials, but cannot submit for review.', 'वर्तमान भर्ती चरण बंद है। आप कोडिंग और प्रमाणपत्र पूरा कर सकते हैं, लेकिन समीक्षा के लिए नहीं भेज सकते।')}</p>}
      <section aria-busy={loading} className="bc-enter mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {loading ? (
          [0, 1, 2].map((idx) => (
            <div key={idx} className="bc-dash-card rounded-xl p-5" aria-hidden="true">
              <div className="h-3 w-28 animate-pulse rounded bg-[#e0dcd4] motion-reduce:animate-none dark:bg-[#34312e]" />
              <div className="mt-3 h-7 w-24 animate-pulse rounded-lg bg-[#eae8e3] motion-reduce:animate-none dark:bg-[#2a2825]" />
              <div className="mt-3 h-3 w-40 animate-pulse rounded bg-[#e0dcd4]/80 motion-reduce:animate-none dark:bg-[#34312e]/80" />
            </div>
          ))
        ) : (
          <>
            <div className="bc-dash-card rounded-xl p-5">
              <p className="text-xs font-medium text-[#575757] dark:text-[#7a7a7a]">{tr('Available Assessments', 'उपलब्ध मूल्यांकन')}</p>
              <p className="font-display tabular-nums mt-2 text-[30px] font-semibold leading-none text-[#000000] dark:text-[#e4e4e4]">
                {String(tasks.length).padStart(2, '0')}
              </p>
              <p className="mt-2 text-[11px] text-[#575757] dark:text-[#8f8f8f]">{tr('Available in your active cohort', 'आपके सक्रिय समूह में उपलब्ध')}</p>
            </div>

            <div className="bc-dash-card rounded-xl p-5">
              <p className="text-xs font-medium text-[#575757] dark:text-[#7a7a7a]">{tr('Identity Vault', 'पहचान वॉल्ट')}</p>
              <p className="font-display mt-2 text-[22px] font-semibold leading-tight text-[#000000] dark:text-[#e4e4e4]">
                {profileComplete ? tr('Ready & Sealed', 'तैयार और गोपनीय') : tr('Action Needed', 'विवरण बाकी')}
              </p>
              <p className="mt-2 text-[11px] text-[#575757] dark:text-[#8f8f8f]">
                {profileComplete
                  ? `${profile.fullName} · ${profile.college}`
                  : tr('Fill name, college, CGPA & skills', 'नाम, कॉलेज, CGPA व कौशल भरें')}
              </p>
            </div>

            <div className="bc-dash-card rounded-xl p-5">
              <p className="text-xs font-medium text-[#575757] dark:text-[#7a7a7a]">{tr('Credential Status', 'प्रमाणपत्र स्थिति')}</p>
              <p className="font-display mt-2 text-[22px] font-semibold leading-tight text-[#000000] dark:text-[#e4e4e4]">
                {liveSession.proofToken ? tr('Signed & Ready', 'जारी किया गया') : liveSession.testReport ? tr('Viva Pending', 'वाइवा लंबित') : tr('Not Started', 'शुरू नहीं हुआ')}
              </p>
              <p className="mt-2 text-[11px] text-[#575757] dark:text-[#8f8f8f]">
                {liveSession.proofClaims ? `${tr('Rubric score', 'रुब्रिक स्कोर')}: ${liveSession.proofClaims.rubricScore}/100` : tr('70% code tests · 30% live defense', '70% कोड टेस्ट · 30% लाइव डिफ़ेंस')}
              </p>
            </div>
          </>
        )}
      </section>

      {!loading && profile !== null && !profileComplete && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f39f7e] bg-[#fbdfd4]/45 px-4 py-3.5 text-xs dark:border-[#97350e] dark:bg-[#321205]/45">
          <div className="flex items-center gap-2.5 text-[#652309] dark:text-[#f7bfa9]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-medium">
              {tr(
                'Complete your Candidate Profile first so your education & portfolio are attached cleanly after the Reveal Gate unlocks.',
                'पहले अपनी उम्मीदवार प्रोफ़ाइल भरें ताकि रिवील गेट खुलने पर आपकी शिक्षा और पोर्टफ़ोलियो सही दिखें।'
              )}
            </span>
          </div>
          <Link to="/profile" className="lg-pill-primary inline-flex h-8 shrink-0 items-center gap-1.5 px-3.5 text-xs font-semibold">
            <span>{tr('Update Profile', 'प्रोफ़ाइल भरें')}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}

      <section className="bc-enter bc-delay-1 mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[#000000] dark:text-[#e4e4e4]">
              {tr('Your Available Assessments', 'आपके उपलब्ध मूल्यांकन')}
            </h2>
            <p className="mt-0.5 text-xs text-[#575757] dark:text-[#8f8f8f]">
              {candidateSkills.length > 0
                ? tr(
                    `Matched to your profile skills: ${candidateSkills.join(', ')}`,
                    `आपकी प्रोफ़ाइल के कौशल से मिलान: ${candidateSkills.join(', ')}`
                  )
                : tr(
                    'Add skills in your profile to highlight matching assessments.',
                    'कौशल के अनुसार असेसमेंट देखने के लिए प्रोफ़ाइल में कौशल जोड़ें।'
                  )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {candidateSkills.length > 0 && matchedTaskCount > 0 && (
              <button
                type="button"
                onClick={() => setSkillFilter('recommended')}
                className={`h-8 rounded-full px-3 text-xs font-medium transition-colors ${
                  skillFilter === 'recommended'
                    ? 'bg-[#eb5e28] text-[#fffcf2]'
                    : 'lg-pill'
                }`}
              >
                {tr(`Skill Matched (${matchedTaskCount})`, `कौशल मिलान (${matchedTaskCount})`)}
              </button>
            )}
            <button
              type="button"
              onClick={() => setSkillFilter('all')}
              className={`h-8 rounded-full px-3 text-xs font-medium transition-colors ${
                skillFilter === 'all' || (skillFilter === 'recommended' && matchedTaskCount === 0)
                  ? 'bg-[#252422] text-[#fffcf2] dark:bg-[#fffcf2] dark:text-[#252422]'
                  : 'lg-pill'
              }`}
            >
              {tr(`All (${tasks.length})`, `सभी (${tasks.length})`)}
            </button>
            {candidateSkills.slice(0, 4).map((skill) => (
              <button
                key={skill}
                type="button"
                onClick={() => setSkillFilter(skillFilter === skill ? 'all' : skill)}
                className={`h-8 rounded-full px-3 text-xs font-medium transition-colors ${
                  skillFilter === skill
                    ? 'bg-[#eb5e28] text-[#fffcf2]'
                    : 'lg-pill'
                }`}
              >
                {skill}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p role="alert" className="mb-4 rounded-xl border border-dashed border-[#ca4713] bg-[#fbdfd4]/70 px-4 py-3 text-xs font-medium text-[#652309] dark:border-[#ef7f53] dark:bg-[#321205] dark:text-[#f7bfa9]">
            {error}
          </p>
        )}

        {loading && (
          <div role="status" aria-live="polite" className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <span className="sr-only">{tr('Loading available assessments…', 'उपलब्ध मूल्यांकन लोड हो रहे हैं…')}</span>
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                aria-hidden="true"
                className="lg-card flex flex-col justify-between rounded-2xl p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-5 w-28 animate-pulse rounded-full bg-[#eae8e3] motion-reduce:animate-none dark:bg-[#2a2825]" />
                    <div className="h-4 w-20 animate-pulse rounded bg-[#e0dcd4] motion-reduce:animate-none dark:bg-[#34312e]" />
                  </div>
                  <div className="mt-4 h-5 w-4/5 animate-pulse rounded-md bg-[#e0dcd4] motion-reduce:animate-none dark:bg-[#34312e]" />
                  <div className="mt-2.5 h-3 w-full animate-pulse rounded bg-[#eae8e3] motion-reduce:animate-none dark:bg-[#2a2825]" />
                  <div className="mt-1.5 h-3 w-5/6 animate-pulse rounded bg-[#eae8e3] motion-reduce:animate-none dark:bg-[#2a2825]" />
                  <div className="lg-well mt-4 space-y-2 rounded-xl p-3">
                    <div className="h-3.5 w-1/2 animate-pulse rounded bg-[#e0dcd4] motion-reduce:animate-none dark:bg-[#34312e]" />
                    <div className="h-2.5 w-2/3 animate-pulse rounded bg-[#e0dcd4]/80 motion-reduce:animate-none dark:bg-[#34312e]/80" />
                  </div>
                  <div className="mt-4 space-y-2.5 border-t border-[#e0dcd4] pt-3 dark:border-[#34312e]">
                    <div className="h-3 w-3/5 animate-pulse rounded bg-[#eae8e3] motion-reduce:animate-none dark:bg-[#2a2825]" />
                    <div className="h-3 w-2/5 animate-pulse rounded bg-[#eae8e3] motion-reduce:animate-none dark:bg-[#2a2825]" />
                    <div className="h-3 w-4/5 animate-pulse rounded bg-[#eae8e3] motion-reduce:animate-none dark:bg-[#2a2825]" />
                  </div>
                </div>
                <div className="mt-5 h-9 w-full animate-pulse rounded-full bg-[#e0dcd4] motion-reduce:animate-none dark:bg-[#34312e]" />
              </div>
            ))}
          </div>
        )}

        {!loading && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {visibleTasks.map(({ item, match }) => {
            const st = getTaskStatus(item.id);
            const isCurrent = item.id === activeTaskId;
            const rec = item.recruiterInfo || {};
            return (
              <article
                key={item.id}
                className={`lg-card flex flex-col justify-between rounded-2xl p-5 transition-colors ${
                  isCurrent ? 'border-[#eb5e28] dark:border-[#ef7f53]' : ''
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${st.tone}`}>
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      <span>{st.label}</span>
                    </span>
                    {match.score > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#16a34a]/40 bg-[#16a34a]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#15803d] dark:border-[#4ade80]/30 dark:text-[#86efac]">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        <span>{match.matchedSkills.slice(0, 2).join(' · ')}</span>
                      </span>
                    ) : (
                      <span className="font-mono-tabular text-[11px] text-[#575757] dark:text-[#7a7a7a]">{item.id}</span>
                    )}
                  </div>

                  <h3 className="font-display mt-3.5 text-lg font-semibold leading-snug text-[#000000] dark:text-[#e4e4e4]">
                    {pickText(item.title, lang)}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#464646] dark:text-[#a7a7a7]">
                    {pickText(item.summary, lang)}
                  </p>

                  {rec.companyName && (
                    <div className="lg-well mt-3.5 rounded-xl p-3 text-xs">
                      <div className="flex items-center gap-1.5 font-semibold text-[#252422] dark:text-[#fffcf2]">
                        <Building2 className="h-3.5 w-3.5 shrink-0 text-[#eb5e28]" aria-hidden="true" />
                        <span className="truncate">{rec.companyName}</span>
                      </div>
                      <p className="mt-1 truncate text-[11px] text-[#575757] dark:text-[#8f8f8f]">
                        {[rec.industry, rec.city].filter(Boolean).join(' · ') || rec.recruiterTitle}
                      </p>
                      {rec.recruiterName && (
                        <p className="mt-0.5 inline-flex items-center gap-1 truncate text-[11px] text-[#6a655e] dark:text-[#928c84]">
                          <MapPin className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
                          <span>{rec.recruiterName}{rec.recruiterTitle ? ` (${rec.recruiterTitle})` : ''}</span>
                        </p>
                      )}
                    </div>
                  )}

                  <div className="mt-4 space-y-2 border-t border-[#e0dcd4] pt-3 text-xs dark:border-[#34312e]">
                    <div className="flex items-center gap-2 text-[#464646] dark:text-[#a7a7a7]">
                      <Layers className="h-3.5 w-3.5 shrink-0 text-[#eb5e28]" aria-hidden="true" />
                      <span className="truncate">{pickText(item.role, lang)}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[#464646] dark:text-[#a7a7a7]">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-[#eb5e28]" aria-hidden="true" />
                      <span>{item.durationMinutes} {tr('minutes', 'मिनट')}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[#464646] dark:text-[#a7a7a7]">
                      <FlaskConical className="h-3.5 w-3.5 shrink-0 text-[#eb5e28]" aria-hidden="true" />
                      <span className="truncate">{(item.stack || []).join(' · ')}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenTask(item, st.target)}
                    className="lg-pill-primary inline-flex h-9 flex-1 items-center justify-center gap-1.5 px-4 text-xs font-semibold"
                  >
                    <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{st.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
          {visibleTasks.length === 0 && (
            <div className="lg-card rounded-2xl p-6 text-center text-xs text-[#575757] md:col-span-3 dark:text-[#8f8f8f]">
              {tr('No assessments match this skill filter yet.', 'इस कौशल फ़िल्टर से कोई असेसमेंट मेल नहीं खाता।')}
            </div>
          )}
          </div>
        )}
      </section>
    </div>
  );
}
