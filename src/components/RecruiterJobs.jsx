import { useEffect, useRef, useState } from 'react';
import { BriefcaseBusiness, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { listRecruiterJobs, postJob, closeJob, fetchJobPipeline } from '../services/api';
import { jobStageLabel, pipelinePhase } from '../services/jobPipeline';
import { useI18n } from '../hooks/useI18n';
import { useBeyondCampus } from '../hooks/useBeyondCampusState';

export default function RecruiterJobs() {
  const { lang, l } = useI18n();
  const { setStaffRound, retryWorkflow } = useBeyondCampus();
  const tr = (en,hi) => lang === 'hi' ? hi : en;
  const [data, setData] = useState(null);
  const [disabled, setDisabled] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState('');
  const [pipeline, setPipeline] = useState(null);
  const [pipelineRefresh, setPipelineRefresh] = useState(0);
  const pipelineKey = refresh + ":" + pipelineRefresh;
  const phase = pipelinePhase(pipeline, selected, pipelineKey);
  const [taskId, setTaskId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const ctrl = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    ctrl.current = controller; setError('');
    listRecruiterJobs(controller.signal)
      .then(result => {
        if (controller.signal.aborted) return;
        setDisabled(false); setData(result);
        setTaskId(old => result.eligibleTasks.some(t=>t.id===old) ? old : result.eligibleTasks[0]?.id || '');
        setSelected(old => result.jobs.some(j=>j.id===old) ? old : result.jobs[0]?.id || '');
      })
      .catch(err => { if (!controller.signal.aborted) { setDisabled(err.status === 404); setError(err.status === 404 ? '' : 'load'); } });
    return () => controller.abort();
  }, [refresh]);

  useEffect(() => {
    const controller = new AbortController();
    setPipeline(null);
    if (selected) fetchJobPipeline(selected, controller.signal)
      .then(result => { if (!controller.signal.aborted) setPipeline({jobId:selected, refresh:pipelineKey, status:'ready', data:result}); })
      .catch(() => { if (!controller.signal.aborted) setPipeline({jobId:selected, refresh:pipelineKey, status:'error'}); });
    return () => controller.abort();
  }, [selected, pipelineKey]);

  async function submit(event) {
    event.preventDefault();
    if (busy || !data?.admissionsEnabled || !taskId || !ctrl.current) return;
    const signal = ctrl.current.signal;
    setBusy(true); setError('');
    try {
      const job = await postJob({taskId, title, description}, signal);
      if (!signal.aborted) { setTitle(''); setDescription(''); setSelected(job.id); setRefresh(n=>n+1); }
    } catch { if (!signal.aborted) setError('create'); }
    finally { if (!signal.aborted) setBusy(false); }
  }

  async function close(job) {
    if (busy || !ctrl.current || !window.confirm(tr('Close applications permanently? Existing applicants can still submit until scores are locked.', 'आवेदन स्थायी रूप से बंद करें? मौजूदा आवेदक स्कोर लॉक होने तक मूल्यांकन भेज सकते हैं।'))) return;
    const signal = ctrl.current.signal;
    setBusy(true); setError('');
    try {
      await closeJob(job.id, signal);
      if (!signal.aborted) { setRefresh(n=>n+1); retryWorkflow(); }
    } catch { if (!signal.aborted) setError('close'); }
    finally { if (!signal.aborted) setBusy(false); }
  }

  if (disabled || (!data && !error)) return null;
  const job = data?.jobs.find(j=>j.id===selected);
  return <section className="lg-card rounded-xl p-5 mb-4" aria-label={tr('Job recruitment', 'नौकरी भर्ती')}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-display text-lg font-semibold flex gap-2 items-center"><BriefcaseBusiness className="h-5 w-5" aria-hidden="true"/>{tr('Jobs & applicant pipeline','नौकरियाँ और आवेदक स्थिति')}</h2>
      <button type="button" disabled={busy} className="lg-pill px-3 py-2 text-xs" onClick={()=>setRefresh(n=>n+1)}>{tr('Refresh jobs','नौकरियाँ अपडेट करें')}</button>
    </div>
    <div className="grid gap-4 lg:grid-cols-2 mt-4">
      {data?.admissionsEnabled ? <form onSubmit={submit} className="lg-well rounded-xl p-4 flex flex-col gap-2">
        <h3 className="font-semibold text-sm">{tr('Post a job','नौकरी पोस्ट करें')}</h3>
        <label className="text-xs" htmlFor="job-assessment">{tr('Private job assessment draft','नौकरी के लिए निजी मूल्यांकन ड्राफ्ट')}</label>
        <select id="job-assessment" value={taskId} onChange={e=>setTaskId(e.target.value)} disabled={busy || !data?.eligibleTasks.length} className="lg-input rounded-lg p-2 text-sm">
          {!data?.eligibleTasks.length && <option value="">{tr('No eligible assessment','कोई योग्य मूल्यांकन नहीं')}</option>}
          {data?.eligibleTasks.map(t=><option className="text-black" value={t.id} key={t.id}>{l(t.title)}</option>)}
        </select>
        {!data?.eligibleTasks.length && <a className="text-xs underline" href="#create-assessment">{tr('Create an assessment below with “Private job draft” selected, then refresh jobs.','नीचे निजी नौकरी ड्राफ्ट चुनकर मूल्यांकन बनाएँ, फिर नौकरियाँ अपडेट करें।')}</a>}
        <label className="text-xs" htmlFor="job-title">{tr('Job title','नौकरी का शीर्षक')}</label>
        <input id="job-title" value={title} onChange={e=>setTitle(e.target.value)} minLength={3} maxLength={160} required className="lg-input rounded-lg p-2 text-sm"/>
        <label className="text-xs" htmlFor="job-description">{tr('Description and requirements','विवरण और आवश्यकताएँ')}</label>
        <textarea id="job-description" value={description} onChange={e=>setDescription(e.target.value)} minLength={10} maxLength={2000} required rows={3} className="lg-input rounded-lg p-2 text-sm"/>
        <button type="submit" disabled={busy || !taskId || title.trim().length<3 || description.trim().length<10} className="lg-pill-primary px-4 py-2 text-xs disabled:opacity-50">{tr('Publish job','नौकरी प्रकाशित करें')}</button>
      </form> : <div className="lg-well rounded-xl p-4 text-sm" role="status">{tr('New job postings and applications are paused. You can still manage existing jobs and close applications.','नई नौकरियाँ और आवेदन रोक दिए गए हैं। आप मौजूदा नौकरियाँ प्रबंधित और आवेदन बंद कर सकते हैं।')}</div>}
      <div className="lg-well rounded-xl p-4 flex flex-col gap-3 min-w-0">
        <h3 className="font-semibold text-sm">{tr('Your jobs','आपकी नौकरियाँ')}</h3>
        {!data?.jobs.length && <p className="text-sm opacity-75">{tr('No jobs posted yet.','अभी कोई नौकरी प्रकाशित नहीं है।')}</p>}
        {Boolean(data?.jobs.length) && <label className="flex flex-col gap-1 text-xs">{tr('Select job','नौकरी चुनें')}<select value={selected} disabled={busy} onChange={e=>setSelected(e.target.value)} className="lg-input rounded-lg p-2 text-sm">{data.jobs.map(j=><option className="text-black" key={j.id} value={j.id}>{j.title}</option>)}</select></label>}
        {job && <>
          <div className="flex flex-wrap gap-2 items-center justify-between"><strong className="text-sm break-words">{job.title}</strong><span className="lg-pill px-2 py-1 text-xs">{job.status==='open'?(data?.admissionsEnabled?tr('Applications open','आवेदन खुले'):tr('Applications paused','आवेदन रुके')):tr('Applications closed','आवेदन बंद')}</span></div>
          <p className="text-xs opacity-75">{tr('Close applications before locking scores. Existing applicants can finish before the review round locks.','स्कोर लॉक करने से पहले आवेदन बंद करें। मौजूदा आवेदक लॉक होने से पहले मूल्यांकन पूरा कर सकते हैं।')}</p>
          {job.status==='open' && <button type="button" disabled={busy} onClick={()=>close(job)} className="lg-pill px-3 py-2 text-xs">{tr('Close applications','आवेदन बंद करें')}</button>}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={()=>{setStaffRound(job.taskId);retryWorkflow();}} className="lg-pill px-3 py-2 text-xs">{tr('Review assessment','मूल्यांकन देखें')}</button>
            <Link to="/recruiter/reveal" onClick={()=>setStaffRound(job.taskId)} className="lg-pill px-3 py-2 text-xs inline-flex gap-1 items-center">{tr('Interview invitations','साक्षात्कार निमंत्रण')}<ArrowRight className="h-3 w-3"/></Link>
          </div>
          {phase === 'ready' ? <div aria-live="polite" className="space-y-2">
            <strong className="text-sm">{pipeline.data.applications.length} {tr(pipeline.data.applications.length === 1 ? 'applicant' : 'applicants','आवेदक')}</strong>
            {pipeline.data.applications.map(a=><div className="flex flex-wrap gap-2 justify-between border-t border-current/10 pt-2 text-xs" key={a.candidateAlias}><span className="font-mono break-all">{a.candidateAlias}</span><span>{jobStageLabel(a.stage,lang)}{a.evidenceStatus==='flagged' ? ' · '+tr('Flagged','फ्लैग') : ''}</span></div>)}
          </div> : phase === 'error' ? <div role="alert" className="text-sm">
            <p>{tr('Could not load the applicant pipeline.','आवेदक स्थिति लोड नहीं हो सकी।')}</p>
            <button type="button" className="lg-pill px-3 py-2 mt-2 text-xs" onClick={()=>setPipelineRefresh(n=>n+1)}>{tr('Retry pipeline','फिर प्रयास करें')}</button>
          </div> : <p role="status" className="text-xs">{tr('Loading pipeline…','आवेदक स्थिति लोड हो रही है…')}</p>}
        </>}
      </div>
    </div>
    {error && <p role="alert" className="text-sm text-red-600 mt-3">{tr('Could not complete the job action. Refresh and check that the assessment is still eligible.','नौकरी कार्रवाई पूरी नहीं हुई। अपडेट करें और मूल्यांकन की योग्यता जाँचें।')}</p>}
  </section>;
}
