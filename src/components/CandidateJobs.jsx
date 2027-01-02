import { useEffect, useRef, useState } from 'react';
import { BriefcaseBusiness, Lock } from 'lucide-react';
import { listJobs, listMyApplications, applyForJob } from '../services/api';
import { jobStageLabel, mergeJobCatalog } from '../services/jobPipeline';
import { useI18n } from '../hooks/useI18n';

export default function CandidateJobs({ offlineOnly, openTask }) {
  const { lang } = useI18n();
  const tr = (en, hi) => lang === 'hi' ? hi : en;
  const [catalog, setCatalog] = useState(null);
  const [disabled, setDisabled] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [refresh, setRefresh] = useState(0);
  const request = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    setBusy('');
    if (offlineOnly) { setCatalog(null); return () => controller.abort(); }
    setError('');
    Promise.all([listJobs(controller.signal), listMyApplications(controller.signal)])
      .then(([jobs, apps]) => { if (!controller.signal.aborted) { setDisabled(false); setCatalog(mergeJobCatalog(jobs, apps)); } })
      .catch(err => { if (!controller.signal.aborted) { setDisabled(err.status === 404); setError(err.status === 404 ? '' : 'load'); } });
    return () => controller.abort();
  }, [refresh, offlineOnly]);

  async function apply(job) {
    if (busy || offlineOnly || !request.current) return;
    const signal = request.current.signal;
    setBusy(job.id); setError('');
    try {
      const application = await applyForJob(job.id, signal);
      if (!signal.aborted) setCatalog(prev => prev.map(item => item.job.id === job.id ? { job: application.job, application } : item));
    } catch { if (!signal.aborted) setError('apply'); }
    finally { if (!signal.aborted) setBusy(''); }
  }

  if (disabled || offlineOnly) return null;
  if (!catalog && !error) return null;
  return <section className="bc-enter lg-card rounded-xl p-5 mt-5" aria-label={tr('Job opportunities', 'नौकरी के अवसर')}>
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <h2 className="font-display text-lg font-semibold flex gap-2 items-center"><BriefcaseBusiness className="h-5 w-5" aria-hidden="true"/>{tr('Job opportunities & my applications', 'नौकरी के अवसर और मेरे आवेदन')}</h2>
      <button type="button" disabled={Boolean(busy)} className="lg-pill px-3 py-2 text-xs" onClick={() => setRefresh(n=>n+1)}>{tr('Refresh status', 'स्थिति अपडेट करें')}</button>
    </div>
    <p className="text-xs mt-1 opacity-75">{tr('Apply first, complete the linked assessment, and share your identity only if you accept an interview invitation.', 'पहले आवेदन करें, जुड़ा मूल्यांकन पूरा करें और साक्षात्कार स्वीकार करने पर ही पहचान साझा करें।')}</p>
    {error && <p role="alert" className="text-sm mt-3 text-red-600">{error === 'apply' ? tr('Application could not be saved. Refresh to check whether the job is still open.', 'आवेदन सेव नहीं हुआ। नौकरी खुली है या नहीं, अपडेट करके देखें।') : tr('Jobs could not be loaded. Try refreshing.', 'नौकरियाँ लोड नहीं हुईं। फिर प्रयास करें।')}</p>}
    {catalog?.length === 0 && <p className="mt-3 text-sm opacity-75">{tr('No open jobs or applications yet.', 'अभी कोई खुली नौकरी या आवेदन नहीं है।')}</p>}
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      {catalog?.map(({job, application}) => <article key={job.id} className="lg-well rounded-xl p-4 flex flex-col gap-2 min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-semibold break-words">{job.title}</h3><span className="lg-pill px-2 py-1 text-[11px]">{application ? jobStageLabel(application.stage, lang) : tr('Open', 'खुली')}</span></div>
        <p className="text-xs opacity-75 break-words">{job.companyName} · {job.stack.join(' · ')}</p>
        <p className="text-sm whitespace-pre-wrap break-words">{job.description}</p>
        {application && <p className="text-xs flex items-center gap-1"><Lock className="h-3 w-3" aria-hidden="true"/>{tr('Blind application · identity requires interview consent', 'गोपनीय आवेदन · पहचान के लिए साक्षात्कार सहमति आवश्यक')}</p>}
        <div className="flex gap-2 flex-wrap mt-auto">
          {!application && job.status === 'open' && <button type="button" disabled={Boolean(busy)} onClick={() => apply(job)} className="lg-pill-primary px-4 py-2 text-xs disabled:opacity-50">{busy === job.id ? tr('Applying…','आवेदन हो रहा है…') : tr('Apply','आवेदन करें')}</button>}
          {application && !application.scoresLocked && <button type="button" onClick={() => openTask(job.taskId)} className="lg-pill-primary px-4 py-2 text-xs">{application.stage === 'applied' ? tr('Start assessment','मूल्यांकन शुरू करें') : tr('View assessment','मूल्यांकन देखें')}</button>}
        </div>
      </article>)}
    </div>
  </section>;
}
