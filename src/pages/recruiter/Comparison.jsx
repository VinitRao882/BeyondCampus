import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Scale, Sparkles, ShieldAlert } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import EvidenceBadge from '../../components/EvidenceBadge';

export default function Comparison() {
  const { t } = useI18n();
  const { candidates, identitiesRevealed } = useBeyondCampus();

  const hiddenGems = candidates.filter(
    (c) => c.resumeBaseline === 'Not shortlisted' && c.shortlisted
  ).length;
  const pedigreeFalsePositives = candidates.filter(
    (c) => c.resumeBaseline === 'Shortlisted' && !c.shortlisted
  ).length;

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
          {t.recruiter.comparisonBadge}
        </span>
        <h1 className="mt-3 text-2xl font-bold text-slate-900 sm:text-3xl">
          {t.recruiter.comparisonTitle}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {t.recruiter.comparisonSubtitle}
        </p>
      </div>

      {/* Bias Impact KPI Strip */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#065f46]">
            <Sparkles className="h-4 w-4" />
            <span>Hidden Talent Surfaced</span>
          </div>
          <p className="mt-1 text-2xl font-bold text-slate-900">{hiddenGems}</p>
          <p className="mt-0.5 text-xs text-slate-600">
            Rejected by résumé screen, ranked #1 by verified code &amp; viva.
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
            <ShieldAlert className="h-4 w-4" />
            <span>Pedigree False Positives Caught</span>
          </div>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {pedigreeFalsePositives}
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            Passed résumé screen on college brand, failed hidden edge-case tests.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <Scale className="h-4 w-4 text-[#059669]" />
            <span>Identity Isolation</span>
          </div>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {identitiesRevealed ? 'Unlocked' : '100% Blind'}
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            College tier revealed only after locking blind scores.
          </p>
        </div>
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
                  {identitiesRevealed && (
                    <span className="block text-xs font-normal text-slate-500">
                      {c.identity.realName} · {c.identity.collegeTier}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {c.testsPassed}/{c.testsTotal} tests · {c.rubricScore}/100 ·{' '}
                  {c.defenseRating}
                </td>
                <td className="px-4 py-3">
                  <EvidenceBadge status={c.evidenceStatus} />
                </td>
                <td className="px-4 py-3 text-slate-600">{c.resumeBaseline}</td>
                <td
                  className={`px-4 py-3 font-bold ${
                    c.shortlisted ? 'text-[#065f46]' : 'text-slate-600'
                  }`}
                >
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
          <span>{t.recruiter.proceedReveal}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
