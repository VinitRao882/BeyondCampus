import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mic, VideoOff, ArrowLeft, ArrowRight } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import { fetchVivaQuestions } from '../../services/api';

export default function LiveViva() {
  const { lang, t } = useI18n();
  const [questions, setQuestions] = useState([]);

  useEffect(() => {
    fetchVivaQuestions().then(setQuestions);
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link
        to="/candidate/workspace"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Workspace</span>
      </Link>

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#065f46] ring-1 ring-emerald-200">
            {t.stub.comingNext}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            <VideoOff className="h-3.5 w-3.5" /> Video optional
          </span>
        </div>

        <h1 className="mt-4 flex items-center gap-2.5 text-2xl font-bold text-slate-900">
          <Mic className="h-6 w-6 text-[#059669]" />
          <span>2-Minute &ldquo;Defend Your Work&rdquo; Viva</span>
        </h1>
        <p className="mt-2 text-sm text-slate-600">{t.stub.stubDesc}</p>

        <div className="mt-6 space-y-3">
          {questions.map((q, idx) => (
            <div
              key={q.id}
              className="rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-[#065f46]">
                Question {idx + 1}
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {q.prompt[lang]}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex justify-end">
          <Link
            to="/candidate/proof-card"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#065f46] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#059669]"
          >
            <span>View Skill Proof Card</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
