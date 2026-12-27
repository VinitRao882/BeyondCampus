import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, ArrowRight, EyeOff, Lock, SlidersHorizontal } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import EvidenceBadge from '../../components/EvidenceBadge';

export default function Dashboard() {
  const { t } = useI18n();
  const {
    candidates,
    shortlistCutoff,
    setShortlistCutoff,
    scoresLocked,
    identitiesRevealed,
  } = useBeyondCampus();

  const [selectedId, setSelectedId] = useState(candidates[0]?.id || 'BC-101');
  const sorted = [...candidates].sort((a, b) => b.rubricScore - a.rubricScore);
  const selected = sorted.find((c) => c.id === selectedId) || sorted[0];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#065f46] ring-1 ring-emerald-200">
              <EyeOff className="h-3.5 w-3.5" /> {t.recruiter.blindActive}
            </span>
            {scoresLocked && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white">
                <Lock className="h-3 w-3" /> {t.recruiter.step1Done}
              </span>
            )}
          </div>
          <h1 className="mt-2 flex items-center gap-2 text-2xl font-bold text-slate-900 sm:text-3xl">
            <Users className="h-6 w-6 text-[#059669]" />
            <span>{t.recruiter.dashboardTitle}</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {t.recruiter.dashboardSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to="/recruiter/comparison"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#065f46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#059669]"
          >
            <span>{t.recruiter.demoComparison}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/recruiter/reveal"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            {t.recruiter.revealGate}
          </Link>
        </div>
      </div>

      {/* Cutoff Control Bar */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <SlidersHorizontal className="h-4 w-4 text-[#059669]" />
          <span>
            {t.recruiter.cutoffLabel}:{' '}
            <strong className="text-[#065f46]">{shortlistCutoff}/100</strong>
          </span>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={50}
            max={90}
            step={5}
            disabled={scoresLocked}
            value={shortlistCutoff}
            onChange={(e) => setShortlistCutoff(Number(e.target.value))}
            aria-label="Shortlist rubric score cutoff"
            className="accent-[#065f46] disabled:opacity-50"
          />
          <span className="text-xs text-slate-500">
            Shortlisted: {sorted.filter((c) => c.shortlisted).length}/{sorted.length}
          </span>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-3">{t.recruiter.colId}</th>
                <th className="px-4 py-3">{t.recruiter.colTests}</th>
                <th className="px-4 py-3">{t.recruiter.colScore}</th>
                <th className="px-4 py-3">{t.recruiter.colStatus}</th>
                <th className="px-4 py-3">{t.recruiter.colDecision}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sorted.map((c) => {
                const isSelected = selected?.id === c.id;
                return (
                  <tr
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-emerald-50/50' : 'hover:bg-slate-50/70'
                    }`}
                  >
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {c.id}
                      {identitiesRevealed && (
                        <span className="block text-xs font-normal text-slate-500">
                          {c.identity.realName}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {c.testsPassed}/{c.testsTotal}
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      {c.rubricScore}/100
                    </td>
                    <td className="px-4 py-3">
                      <EvidenceBadge status={c.evidenceStatus} />
                    </td>
                    <td
                      className={`px-4 py-3 font-semibold ${
                        c.shortlisted ? 'text-[#065f46]' : 'text-slate-600'
                      }`}
                    >
                      {c.blindShortlist}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Blind Dossier Sidebar */}
        {selected && (
          <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                {selected.id} · Blind Dossier
              </h2>
              <EvidenceBadge status={selected.evidenceStatus} />
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <span className="font-semibold text-slate-700">
                  {t.recruiter.colDefense}: {selected.defenseRating}
                </span>
                <p className="mt-1 leading-relaxed text-slate-600">
                  {selected.vivaSummary}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <span className="font-semibold text-slate-700">
                  Reviewer Decision Note
                </span>
                <p className="mt-1 leading-relaxed text-slate-600">
                  {selected.reviewerDecision.note}
                </p>
              </div>

              <div className="rounded-xl border border-dashed border-slate-300 p-3 text-slate-500">
                {identitiesRevealed ? (
                  <p className="font-medium text-slate-800">
                    {selected.identity.realName} · {selected.identity.college} (
                    {selected.identity.cgpa})
                  </p>
                ) : (
                  <p>
                    Name, college tier, and CGPA stay locked until Reveal Gate
                    confirmation.
                  </p>
                )}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
