import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, ArrowLeft } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import { fetchCandidates } from '../../services/api';
import EvidenceBadge from '../../components/EvidenceBadge';

export default function Console() {
  const { t } = useI18n();
  const [candidates, setCandidates] = useState([]);

  useEffect(() => {
    fetchCandidates().then(setCandidates);
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{t.stub.backHome}</span>
      </Link>

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#065f46] ring-1 ring-emerald-200">
          {t.stub.comingNext}
        </span>
        <h1 className="mt-3 flex items-center gap-2.5 text-2xl font-bold text-slate-900">
          <ClipboardCheck className="h-6 w-6 text-[#059669]" />
          <span>Reviewer Console</span>
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Flag queue, edit/paste timeline, redacted transcripts, and Clear /
          Uphold controls. {t.stub.stubDesc}
        </p>

        <div className="mt-6 space-y-3">
          {candidates.map((c) => (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
            >
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {c.id} · {c.label}
                </p>
                <p className="text-xs text-slate-600">
                  {c.reviewerDecision.note}
                </p>
              </div>
              <EvidenceBadge status={c.evidenceStatus} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
