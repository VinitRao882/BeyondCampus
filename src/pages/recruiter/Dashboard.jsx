import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, ArrowRight, EyeOff } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import { fetchCandidates } from '../../services/api';
import EvidenceBadge from '../../components/EvidenceBadge';

export default function Dashboard() {
  const { t } = useI18n();
  const [candidates, setCandidates] = useState([]);

  useEffect(() => {
    fetchCandidates().then(setCandidates);
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#065f46] ring-1 ring-emerald-200">
            <EyeOff className="h-3.5 w-3.5" /> Blind Mode Active
          </span>
          <h1 className="mt-2 flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Users className="h-6 w-6 text-[#059669]" />
            <span>Recruiter Blind Shortlist</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t.stub.stubDesc}</p>
        </div>

        <div className="flex gap-2">
          <Link
            to="/recruiter/comparison"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#065f46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#059669]"
          >
            <span>Demo Comparison</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/recruiter/reveal"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Reveal Gate
          </Link>
        </div>
      </div>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
            <tr>
              <th className="px-4 py-3">Anonymous ID</th>
              <th className="px-4 py-3">Tests Passed</th>
              <th className="px-4 py-3">Rubric Score</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Blind Decision</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {candidates.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-bold text-slate-900">{c.id}</td>
                <td className="px-4 py-3">
                  {c.testsPassed}/{c.testsTotal}
                </td>
                <td className="px-4 py-3 font-semibold">{c.rubricScore}/100</td>
                <td className="px-4 py-3">
                  <EvidenceBadge status={c.evidenceStatus} />
                </td>
                <td className="px-4 py-3 font-medium text-[#065f46]">
                  {c.blindShortlist}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
