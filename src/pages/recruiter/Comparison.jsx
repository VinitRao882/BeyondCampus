import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import { fetchCandidates } from '../../services/api';
import EvidenceBadge from '../../components/EvidenceBadge';

export default function Comparison() {
  const { t } = useI18n();
  const [candidates, setCandidates] = useState([]);

  useEffect(() => {
    fetchCandidates().then(setCandidates);
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link
        to="/recruiter/dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Dashboard</span>
      </Link>

      <div className="mt-4">
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#065f46] ring-1 ring-emerald-200">
          Must-Show Demo · 3 Synthetic Candidates
        </span>
        <h1 className="mt-3 text-2xl font-bold text-slate-900 sm:text-3xl">
          Résumé Baseline vs. Blind Shortlist
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          College tier stays hidden behind the Reveal Gate until scores are
          locked. {t.stub.stubDesc}
        </p>
      </div>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#065f46] text-xs font-semibold uppercase tracking-wider text-white">
            <tr>
              <th className="px-4 py-3">Candidate (Blind ID)</th>
              <th className="px-4 py-3">Work Evidence</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Résumé Baseline</th>
              <th className="px-4 py-3">Blind Shortlist</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {candidates.map((c) => (
              <tr key={c.id} className="hover:bg-emerald-50/30">
                <td className="px-4 py-3 font-bold text-slate-900">
                  {c.label} ({c.id})
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {c.testsPassed}/{c.testsTotal} tests · {c.defenseRating}
                </td>
                <td className="px-4 py-3">
                  <EvidenceBadge status={c.evidenceStatus} />
                </td>
                <td className="px-4 py-3 text-slate-600">{c.resumeBaseline}</td>
                <td className="px-4 py-3 font-bold text-[#065f46]">
                  {c.blindShortlist}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-5 flex justify-end">
        <Link
          to="/recruiter/reveal"
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <span>Proceed to Reveal Gate</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
