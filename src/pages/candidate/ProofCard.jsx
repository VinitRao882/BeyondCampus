import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import EvidenceBadge from '../../components/EvidenceBadge';

export default function ProofCard() {
  const { t } = useI18n();

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <Link
        to="/candidate/viva"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Live Viva</span>
      </Link>

      <div className="mt-4 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#065f46]">
            <ShieldCheck className="h-4 w-4" />
            JWS (SHA-256) Skill Proof Card
          </span>
          <EvidenceBadge status="verified" />
        </div>

        <h1 className="mt-4 text-2xl font-bold text-slate-900">
          Anonymous ID: BC-101
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Python Backend Developer Intern — FastAPI Debugging
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
          <div>
            <span className="block text-xs text-slate-500">Hidden Tests</span>
            <span className="font-bold text-slate-900">5 / 5 passed</span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Rubric Score</span>
            <span className="font-bold text-[#065f46]">92 / 100</span>
          </div>
        </div>

        <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
          <span>{t.stub.stubDesc} (Interactive copy/verify coming next.)</span>
        </p>

        <div className="mt-6 flex justify-end">
          <Link
            to="/"
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            {t.stub.backHome}
          </Link>
        </div>
      </div>
    </div>
  );
}
