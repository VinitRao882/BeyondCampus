import { useState } from 'react';
import { createTaskApi, USE_MOCK_API } from '../../services/api';
export default function TaskPublisher() {
  const [status, setStatus] = useState('');
  const [pending, setPending] = useState(false);
  if (USE_MOCK_API) return null;
  async function publish(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = new FormData(form);
    setPending(true); setStatus('');
    try {
      const cases = JSON.parse(fields.get('cases'));
      if (!Array.isArray(cases) || cases.length < 1 || cases.length > 5) throw new Error('Supply 1–5 test cases.');
      await createTaskApi({
        id: fields.get('id'), title: fields.get('title'), role: fields.get('role'),
        summary: fields.get('summary'), starterCode: fields.get('starterCode'),
        durationMinutes: Number(fields.get('duration')), hiddenCases: cases,
        requirements: ['Read input from stdin; print exactly the required output.'],
        hiddenTestsPreview: cases.map((_, i) => 'Hidden test ' + (i+1)),
      });
      setStatus('Task published. Candidates can select it in Task Brief.'); form.reset();
    } catch (err) { setStatus(err.message || 'Publishing failed.'); }
    finally { setPending(false); }
  }
  const input = 'lg-input w-full rounded-lg p-2 text-sm';
  return <details className="lg-card mt-4 rounded-xl p-4">
    <summary className="cursor-pointer text-sm font-semibold">Create coding task</summary>
    <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={publish}>
      <label>Task ID<input className={input} name="id" required pattern="[a-z0-9-]{3,64}" placeholder="task-python-example"/></label>
      <label>Title<input className={input} name="title" required minLength={3}/></label>
      <label>Role<input className={input} name="role" required minLength={2}/></label>
      <label>Duration (minutes)<input className={input} name="duration" type="number" min={5} max={180} defaultValue={25} required/></label>
      <label className="sm:col-span-2">Problem statement<textarea className={input} name="summary" required minLength={10}/></label>
      <label className="sm:col-span-2">Python starter code<textarea className={input} name="starterCode" required rows={4}/></label>
      <label className="sm:col-span-2">Private stdin/output test cases (JSON; 1–5)<textarea className={input} name="cases" required rows={4} placeholder={'[{"stdin":"2\\n","expectedOutput":"4"}]'}/></label>
      <button className="lg-pill-primary px-4 py-2 text-sm" disabled={pending}>{pending ? 'Publishing…' : 'Publish task'}</button>
      {status && <p role="status" className="sm:col-span-2 text-sm">{status}</p>}
    </form>
  </details>;
}
