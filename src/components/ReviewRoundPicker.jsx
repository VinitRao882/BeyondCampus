import { useBeyondCampus } from '../hooks/useBeyondCampusState';
import { useI18n } from '../hooks/useI18n';
import { USE_MOCK_API } from '../services/api';

export default function ReviewRoundPicker() {
  const { lang, l } = useI18n();
  const { reviewRounds, roundId, setStaffRound, refreshReviewRounds, roundReady, historical, workflowError, retryWorkflow } = useBeyondCampus();
  if (USE_MOCK_API) return null;
  return <div className="lg-card mb-4 flex flex-wrap items-center gap-3 rounded-xl p-3">
    <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
      {lang === 'hi' ? 'मूल्यांकन चुनें' : 'Choose assessment'}
      <select className="max-w-full rounded border bg-transparent p-2 text-sm" value={roundId} onChange={e => setStaffRound(e.target.value)}>
        {reviewRounds.map(task => <option className="text-black" key={task.id} value={task.id}>{l(task.title)}</option>)}
        <option className="text-black" value="legacy">{lang === 'hi' ? 'पुराना समूह (केवल देखें)' : 'Previous cohort (read-only)'}</option>
      </select>
    </label>
    <button type="button" onClick={refreshReviewRounds} className="lg-pill px-3 py-1 text-xs">{lang === 'hi' ? 'सूची अपडेट करें' : 'Refresh list'}</button>
    {!roundReady && <span role="status" className="text-xs">{workflowError || (lang === 'hi' ? 'लोड हो रहा है…' : 'Loading assessment…')}</span>}
    {!roundReady && workflowError && <button type="button" className="lg-pill px-3 py-1 text-xs" onClick={retryWorkflow}>{lang === "hi" ? "फिर कोशिश करें" : "Retry connection"}</button>}
    {historical && <span className="text-xs">{lang === 'hi' ? 'पुराने परिणाम सुरक्षित हैं।' : 'Previous results are preserved; choose an assessment for new reviews.'}</span>}
  </div>;
}
