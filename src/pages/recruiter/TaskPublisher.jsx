import { useEffect, useState } from 'react';
import { Clock, Layers, Plus, Sparkles, X } from 'lucide-react';
import { createTaskApi, listTasks, USE_MOCK_API } from '../../services/api';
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
  const tr = (en, hi) => (lang === 'hi' ? hi : en);

  const [tasks, setTasks] = useState([]);
  const [openForm, setOpenForm] = useState(false);
  const [casesText, setCasesText] = useState(SAMPLE_CASES);
  const [starterText, setStarterText] = useState('n = int(input().strip())\nprint(n * 2)\n');
  const [status, setStatus] = useState({ type: '', text: '' });
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    listTasks()
      .then((list) => {
        if (active && Array.isArray(list)) setTasks(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (USE_MOCK_API) return null;

  async function publish(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = new FormData(form);
    setPending(true);
    setStatus({ type: '', text: '' });
    try {
      const cases = JSON.parse(casesText);
      if (!Array.isArray(cases) || cases.length < 1 || cases.length > 5) {
        throw new Error(tr('Supply 1–5 JSON test cases.', '1–5 JSON टेस्ट केस दर्ज करें।'));
      }
      const created = await createTaskApi({
        id: String(fields.get('id') || '').trim(),
        title: String(fields.get('title') || '').trim(),
        role: String(fields.get('role') || '').trim(),
        summary: String(fields.get('summary') || '').trim(),
        starterCode: starterText,
        durationMinutes: Number(fields.get('duration')) || 25,
        hiddenCases: cases,
        requirements: ['Read input from stdin and print exact expected output.'],
        hiddenTestsPreview: cases.map((_, i) => `Hidden test case ${i + 1}`),
      });
      setTasks((prev) => [...prev, created]);
      setStatus({
        type: 'ok',
        text: tr(
          `Published "${created.id}". Candidates now see it on their Dashboard & Task Brief.`,
          `"${created.id}" प्रकाशित हो गया। यह अब उम्मीदवारों के डैशबोर्ड पर दिखाई देगा।`
        ),
      });
      form.reset();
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
          <div>
            <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">
              {tr('Task ID (slug)', 'टास्क ID (स्लग)')}
            </label>
            <input className={inputClass} name="id" required pattern="[a-z0-9-]{3,64}" placeholder="task-arrays-004" />
          </div>
          <div>
            <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">
              {tr('Duration (minutes)', 'अवधि (मिनट)')}
            </label>
            <input className={inputClass} name="duration" type="number" min={5} max={180} defaultValue={25} required />
          </div>
          <div>
            <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">
              {tr('Assessment Title', 'असेसमेंट शीर्षक')}
            </label>
            <input className={inputClass} name="title" required minLength={3} placeholder="Double Input Pipeline" />
          </div>
          <div>
            <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">
              {tr('Target Role', 'लक्षित भूमिका')}
            </label>
            <input className={inputClass} name="role" required minLength={2} placeholder="Backend Engineer Intern" />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium text-[#403d39] dark:text-[#ccc5b9]">
              {tr('Problem Statement', 'समस्या विवरण')}
            </label>
            <textarea className={inputClass} name="summary" rows={2} required minLength={10} placeholder="Read stdin input and print the required output cleanly." />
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
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={() => setOpenForm(false)} className="lg-pill h-9 px-4 text-xs font-medium">
              {tr('Cancel', 'रद्द करें')}
            </button>
            <button type="submit" disabled={pending} className="lg-pill-primary h-9 px-5 text-xs font-semibold disabled:opacity-60">
              {pending ? tr('Publishing…', 'प्रकाशित हो रहा है…') : tr('Publish Assessment', 'असेसमेंट प्रकाशित करें')}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
