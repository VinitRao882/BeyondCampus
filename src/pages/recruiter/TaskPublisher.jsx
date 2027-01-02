import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Clock, Layers, Plus, ShieldCheck, Sparkles, X } from 'lucide-react';
import { createTaskApi, fetchRecruiterProfileApi, generateProblemTwinApi, listTasks, listRecruiterJobs, USE_MOCK_API } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../hooks/useI18n';

const SAMPLE_CASES = JSON.stringify(
  [
    { stdin: '2\n', expectedOutput: '4' },
    { stdin: '5\n', expectedOutput: '10' },
  ],
  null,
  2
);

const pickText = (field, lang) => (typeof field === 'string' ? field : field?.[lang] || field?.en || '');

export default function TaskPublisher() {
  const { lang } = useI18n();
  const { session } = useAuth();
  const tr = (en, hi) => (lang === 'hi' ? hi : en);

  const [tasks, setTasks] = useState([]);
  const [jobDraftEnabled, setJobDraftEnabled] = useState(false);
  const [jobOnly, setJobOnly] = useState(false);
  const [recruiterProfile, setRecruiterProfile] = useState(null);
  const [openForm, setOpenForm] = useState(false);
  const [taskId, setTaskId] = useState('');
  const [duration, setDuration] = useState(25);
  const [title, setTitle] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [stackInput, setStackInput] = useState('Python, FastAPI');
  const [summary, setSummary] = useState('');
  const [casesText, setCasesText] = useState(SAMPLE_CASES);
  const [starterText, setStarterText] = useState('n = int(input().strip())\nprint(n * 2)\n');
  const [rawConfidential, setRawConfidential] = useState('');
  const [companyTerms, setCompanyTerms] = useState('');
  const [generatingTwin, setGeneratingTwin] = useState(false);
  const [twinNotice, setTwinNotice] = useState('');
  const [status, setStatus] = useState({ type: '', text: '' });
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setJobDraftEnabled(false);
    setJobOnly(false);
    listTasks()
      .then((list) => {
        if (active && Array.isArray(list)) setTasks(list);
      })
      .catch(() => {});
    if (!USE_MOCK_API && session?.role === "recruiter") {
      listRecruiterJobs(controller.signal).then(data => { if (active) setJobDraftEnabled(Boolean(data.admissionsEnabled)); }).catch(() => { if (active) setJobDraftEnabled(false); });
    }
    const key = session?.userId || session?.email || session?.id || 'local';
    fetchRecruiterProfileApi(key)
      .then((prof) => {
        if (active && prof) setRecruiterProfile(prof);
      })
      .catch(() => {});
    return () => {
      active = false;
      controller.abort();
    };
  }, [session?.userId, session?.email, session?.id]);

  if (USE_MOCK_API) return null;

  async function handleGenerateTwin() {
    if (generatingTwin || rawConfidential.trim().length < 15) return;
    setGeneratingTwin(true);
    setStatus({ type: '', text: '' });
    setTwinNotice('');
    try {
      const twin = await generateProblemTwinApi({
        rawProblem: rawConfidential.trim(),
        companyTerms: companyTerms.split(',').map((s) => s.trim()).filter(Boolean),
        targetRole: targetRole.trim() || 'Backend Developer Intern',
        durationMinutes: Number(duration) || 25,
      });
      setTaskId(twin.id || '');
      setTitle(twin.title || '');
      setTargetRole(twin.role || targetRole || 'Backend Developer Intern');
      setDuration(twin.durationMinutes || 25);
      setSummary(twin.summary || '');
      setStarterText(twin.starterCode || starterText);
      if (Array.isArray(twin.hiddenCases)) {
        setCasesText(JSON.stringify(twin.hiddenCases, null, 2));
      }
      setTwinNotice(
        tr(
          `Problem Twin generated (${twin.redactedCount || 0} confidential items scrubbed via ${twin.engine}). Review & edit below before clicking Approve & Publish.`,
          `प्रॉब्लम ट्विन तैयार है (${twin.redactedCount || 0} गोपनीय शब्द हटाए गए · ${twin.engine})। प्रकाशित करने से पहले नीचे समीक्षा करें।`
        )
      );
    } catch (err) {
      setStatus({ type: 'err', text: err.message || tr('Could not generate Problem Twin.', 'प्रॉब्लम ट्विन तैयार नहीं हो सका।') });
    } finally {
      setGeneratingTwin(false);
    }
  }

  async function publish(e) {
    e.preventDefault();
    setPending(true);
    setStatus({ type: '', text: '' });
    try {
      const cases = JSON.parse(casesText);
      if (!Array.isArray(cases) || cases.length < 1 || cases.length > 5) {
        throw new Error(tr('Supply 1–5 JSON test cases.', '1–5 JSON टेस्ट केस दर्ज करें।'));
      }
      const cleanStack = stackInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const created = await createTaskApi({
        id: taskId.trim(),
        jobOnly: jobDraftEnabled && jobOnly,
        title: title.trim(),
        role: targetRole.trim(),
        stack: cleanStack.length > 0 ? cleanStack : ['Python 3.11'],
        summary: summary.trim(),
        starterCode: starterText,
        durationMinutes: Number(duration) || 25,
        hiddenCases: cases,
        requirements: ['Read input from stdin and print exact expected output.'],
        hiddenTestsPreview: cases.map((_, i) => `Hidden test case ${i + 1}`),
      });
      if (!created.jobOnly) setTasks((prev) => [...prev, created]);
      setStatus({
        type: 'ok',
        text: created.jobOnly ? tr(`Private draft "${created.id}" saved. Refresh Jobs above to publish it with a job.`, `निजी ड्राफ्ट "${created.id}" सहेजा गया। नौकरी प्रकाशित करने के लिए ऊपर नौकरियाँ अपडेट करें।`) : tr(
          `Approved & published "${created.id}". Candidates now see it on their Dashboard & Task Brief.`,
          `"${created.id}" स्वीकृत और प्रकाशित हो गया। यह अब उम्मीदवारों के डैशबोर्ड पर दिखाई देगा।`
        ),
      });
      setJobOnly(false);
      setTaskId('');
      setTitle('');
      setTargetRole('');
      setSummary('');
      setRawConfidential('');
      setCompanyTerms('');
      setTwinNotice('');
      setOpenForm(false);
    } catch (err) {
      setStatus({ type: 'err', text: err.message || tr('Publishing failed.', 'टास्क प्रकाशन विफल रहा।') });
    } finally {
      setPending(false);
    }
  }

  const inputClass =
    'lg-input mt-1 w-full rounded-lg px-3 py-2 text-xs text-[#252422] placeholder:text-[#928c84] focus:border-[#eb5e28] focus:outline-none dark:text-[#fffcf2] dark:placeholder:text-[#807d76] dark:focus:border-[#ef7f53]';

  return (
    <section className="lg-card mt-5 rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">
            {tr('Published Assessments', 'प्रकाशित असेसमेंट')}
          </h2>
          <p className="mt-0.5 text-xs text-[#575757] dark:text-[#7a7a7a]">
            {tr(
              'Active tasks shown on Candidate Dashboards with private server-side test cases.',
              'उम्मीदवार डैशबोर्ड पर दिखने वाले सक्रिय टास्क (निजी सर्वर टेस्ट केस सुरक्षित हैं)।'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setStatus({ type: '', text: '' });
            setOpenForm((prev) => !prev);
          }}
          className="lg-pill-primary inline-flex h-9 items-center gap-1.5 px-4 text-xs font-semibold"
        >
          {openForm ? <X className="h-3.5 w-3.5" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
          <span>{openForm ? tr('Close', 'बंद करें') : tr('Create Assessment', 'नया टास्क बनाएँ')}</span>
        </button>
      </div>

      {status.text && (
        <p
          role={status.type === 'err' ? 'alert' : 'status'}
          className={`mt-3 rounded-lg border px-3.5 py-2 text-xs font-medium ${
            status.type === 'err'
              ? 'border-dashed border-[#ca4713] bg-[#fbdfd4]/70 text-[#652309] dark:border-[#ef7f53] dark:bg-[#321205] dark:text-[#f7bfa9]'
              : 'border-[#e0dcd4] bg-[#f5f3f1] text-[#252422] dark:border-[#403d39] dark:bg-[#161615] dark:text-[#fffcf2]'
          }`}
        >
          {status.text}
        </p>
      )}

      {tasks.length > 0 && (
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          {tasks.map((item) => (
            <div key={item.id} className="lg-well rounded-xl p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tabular text-[11px] font-semibold text-[#eb5e28] dark:text-[#ef7f53]">{item.id}</span>
                <span className="inline-flex items-center gap-1 text-[11px] text-[#575757] dark:text-[#8f8f8f]">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {item.durationMinutes}m
                </span>
              </div>
              <p className="font-display mt-1.5 font-semibold text-[#000000] dark:text-[#e4e4e4]">{pickText(item.title, lang)}</p>
              <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[#575757] dark:text-[#8f8f8f]">
                <Layers className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{pickText(item.role, lang)}</span>
              </p>
            </div>
          ))}
        </div>
      )}

      {openForm && (
        <form onSubmit={publish} className="mt-5 grid gap-3.5 border-t border-[#e0dcd4] pt-4 text-xs sm:grid-cols-2 dark:border-[#34312e]">
          <div className="lg-well rounded-xl p-4 sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#eb5e28]" aria-hidden="true" />
                <span className="font-display text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">
                  {tr('Confidential Problem Twin (AI Sanitizer)', 'गोपनीय प्रॉब्लम ट्विन (AI सैनिटाइज़र)')}
                </span>
              </div>
              <button
                type="button"
                disabled={generatingTwin || rawConfidential.trim().length < 15}
                onClick={handleGenerateTwin}
                className="lg-pill-dark inline-flex h-8 items-center gap-1.5 px-3.5 text-[11px] font-semibold disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>{generatingTwin ? tr('Sanitizing…', 'तैयार हो रहा है…') : tr('Sanitize & Generate Twin', 'गोपनीय डेटा हटाएँ व ट्विन बनाएँ')}</span>
              </button>
            </div>
            <p className="mt-1 text-[11px] text-[#575757] dark:text-[#8f8f8f]">
              {tr(
                'Paste an internal production bug below; company URLs, emails, and listed proprietary terms are scrubbed into a safe equivalent task for your approval.',
                'आंतरिक समस्या यहाँ पेस्ट करें; कंपनी के नाम, ईमेल और URL हटाकर एक सुरक्षित समकक्ष टास्क ड्राफ्ट तैयार होगा।'
              )}
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <textarea
                rows={2}
                value={rawConfidential}
                onChange={(e) => setRawConfidential(e.target.value)}
                placeholder={tr('e.g. AcmePay internal ledger https://internal.acmepay.dev failed when negative invoice line items arrived...', 'उदा. आंतरिक बिलिंग सेवा में नेगेटिव मान आने पर त्रुटि...')}
                className={`${inputClass} sm:col-span-2`}
              />
              <input
                type="text"
                value={companyTerms}
                onChange={(e) => setCompanyTerms(e.target.value)}
                placeholder={tr('Confidential terms (comma separated)', 'गोपनीय शब्द (कॉमा से अलग)')}
                className={inputClass}
              />
            </div>
            {twinNotice && (
              <p role="status" className="mt-2 text-[11px] font-medium text-[#15803d] dark:text-[#86efac]">
                {twinNotice}
              </p>
            )}
          </div>

          <div>
            <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">
              {tr('Task ID (slug)', 'टास्क ID (स्लग)')}
            </label>
            <input className={inputClass} name="id" required pattern="[a-z0-9\-]{3,64}" value={taskId} onChange={(e) => setTaskId(e.target.value)} placeholder="task-arrays-004" />
          </div>
          <div>
            <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">
              {tr('Duration (minutes)', 'अवधि (मिनट)')}
            </label>
            <input className={inputClass} name="duration" type="number" min={5} max={180} value={duration} onChange={(e) => setDuration(Number(e.target.value) || 25)} required />
          </div>
          <div>
            <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">
              {tr('Assessment Title', 'असेसमेंट शीर्षक')}
            </label>
            <input className={inputClass} name="title" required minLength={3} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Double Input Pipeline" />
          </div>
          <div>
            <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">
              {tr('Target Role', 'लक्षित भूमिका')}
            </label>
            <input className={inputClass} name="role" required minLength={2} value={targetRole} onChange={(e) => setTargetRole(e.target.value)} placeholder="Backend Engineer Intern" />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">
              {tr('Required Skills / Stack (comma separated)', 'आवश्यक कौशल / टेक स्टैक (कॉमा से अलग)')}
            </label>
            <input className={inputClass} value={stackInput} onChange={(e) => setStackInput(e.target.value)} placeholder="Python, FastAPI, SQL, Rate Limiting" />
          </div>
          <div className="lg-well flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 sm:col-span-2">
            <div className="flex items-center gap-2 text-[11px] text-[#403d39] dark:text-[#ccc5b9]">
              <Building2 className="h-3.5 w-3.5 text-[#eb5e28]" aria-hidden="true" />
              <span>
                {recruiterProfile?.organization
                  ? tr(
                      `Visible to candidates: ${recruiterProfile.organization}${recruiterProfile.city ? ` · ${recruiterProfile.city}` : ''}`,
                      `उम्मीदवारों को दिखेगा: ${recruiterProfile.organization}${recruiterProfile.city ? ` · ${recruiterProfile.city}` : ''}`
                    )
                  : tr(
                      'Add your Company Name & Hiring Profile in Profile Settings so candidates see company details.',
                      'प्रोफ़ाइल सेटिंग्स में अपनी कंपनी का नाम जोड़ें ताकि उम्मीदवार विवरण देख सकें।'
                    )}
              </span>
            </div>
            <Link to="/profile" className="text-[11px] font-semibold text-[#eb5e28] hover:underline dark:text-[#ef7f53]">
              {tr('Manage Company Profile →', 'कंपनी प्रोफ़ाइल बदलें →')}
            </Link>
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">
              {tr('Problem Statement', 'समस्या विवरण')}
            </label>
            <textarea className={inputClass} name="summary" rows={2} required minLength={10} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Read stdin input and print the required output cleanly." />
          </div>
          <div>
            <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">
              {tr('Python Starter Code', 'Python स्टार्टर कोड')}
            </label>
            <textarea className={`code-editor ${inputClass}`} rows={5} value={starterText} onChange={(e) => setStarterText(e.target.value)} required />
          </div>
          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">
                {tr('Private Test Cases (JSON, 1–5)', 'निजी टेस्ट केस (JSON, 1–5)')}
              </label>
              <button
                type="button"
                onClick={() => setCasesText(SAMPLE_CASES)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#eb5e28] hover:underline dark:text-[#ef7f53]"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>{tr('Reset sample', 'सैंपल रीसेट')}</span>
              </button>
            </div>
            <textarea className={`code-editor ${inputClass}`} rows={5} value={casesText} onChange={(e) => setCasesText(e.target.value)} required />
          </div>
          {jobDraftEnabled && <label className="flex items-start gap-2 sm:col-span-2 text-xs">
            <input type="checkbox" checked={jobOnly} onChange={e=>setJobOnly(e.target.checked)} />
            <span>{tr('Private job draft — candidates cannot see or attempt this assessment until you publish a linked job and they apply.','निजी नौकरी ड्राफ्ट — नौकरी प्रकाशित होने और आवेदन के बाद ही उम्मीदवार मूल्यांकन देख या दे सकते हैं।')}</span>
          </label>}
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={() => setOpenForm(false)} className="lg-pill h-9 px-4 text-xs font-medium">
              {tr('Cancel', 'रद्द करें')}
            </button>
            <button type="submit" disabled={pending} className="lg-pill-primary h-9 px-5 text-xs font-semibold disabled:opacity-60">
              {pending ? tr('Saving…', 'सहेजा जा रहा है…') : jobOnly && jobDraftEnabled ? tr('Save private job draft','निजी ड्राफ्ट सहेजें') : tr('Approve & Publish Assessment', 'स्वीकृत करें और प्रकाशित करें')}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
