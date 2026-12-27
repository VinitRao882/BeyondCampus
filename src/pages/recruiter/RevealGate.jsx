import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Unlock, ArrowLeft, ShieldCheck } from 'lucide-react';
import { fetchCandidates } from '../../services/api';
import EvidenceBadge from '../../components/EvidenceBadge';

export default function RevealGate() {
  const [candidates, setCandidates] = useState([]);
  const [confirmedLock, setConfirmedLock] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    fetchCandidates().then(setCandidates);
  }, []);

  const ordered = [...candidates].sort((a, b) => a.blindRank - b.blindRank);

  const handleToggleReveal = () => {
    if (!revealed && !confirmedLock) return;
    setRevealed((prev) => !prev);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/recruiter/comparison"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-[#A3B1C2] dark:hover:text-[#EEF2F6]"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        <span>Back to Comparison</span>
      </Link>

      <section className="bc-enter mt-4 rounded-2xl border border-slate-900/[0.08] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-8 dark:border-white/[0.09] dark:bg-[#111926] dark:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-900/[0.07] pb-5 dark:border-white/[0.07]">
          <div>
            <h1 className="flex items-center gap-2.5 text-2xl font-medium tracking-[-0.02em] text-slate-900 dark:text-[#EEF2F6]">
              {revealed ? (
                <Unlock className="h-5 w-5 text-[#059669] dark:text-[#34D399]" strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <Lock className="h-5 w-5 text-slate-600 dark:text-[#A3B1C2]" strokeWidth={1.6} aria-hidden="true" />
              )}
              <span>Reveal Gate</span>
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-[#A3B1C2]">
              Confirm blind scores are locked before unveiling candidate names, colleges, and CGPA from the identity vault
            </p>
          </div>

          <button
            type="button"
            onClick={handleToggleReveal}
            disabled={!revealed && !confirmedLock}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#064E3B] px-5 text-sm font-medium text-white transition-colors hover:bg-[#052E16] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#10B981] dark:text-[#042F2E] dark:hover:bg-[#34D399]"
          >
            {revealed ? (
              <>
                <Lock className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                <span>Re-lock identities</span>
              </>
            ) : (
              <>
                <Unlock className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                <span>Reveal identities</span>
              </>
            )}
          </button>
        </div>

        {!revealed && (
          <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-900/[0.08] bg-slate-50 p-4 text-sm text-slate-700 dark:border-white/[0.08] dark:bg-[#0E1520] dark:text-[#A3B1C2]">
            <input
              type="checkbox"
              checked={confirmedLock}
              onChange={(e) => setConfirmedLock(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#064E3B] focus:ring-[#064E3B] dark:border-white/20 dark:bg-[#111926]"
            />
            <span>
              I confirm that blind rubric scores and shortlist decisions are finalized prior to viewing real names or college pedigree
            </span>
          </label>
        )}

        <div className="mt-6 space-y-3">
          {ordered.map((c) => (
            <div
              key={c.id}
              className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 text-sm transition-colors ${
                revealed && c.shortlisted
                  ? 'border-emerald-300/90 bg-emerald-50/50 dark:border-emerald-500/30 dark:bg-emerald-500/[0.07]'
                  : 'border-slate-900/[0.07] bg-slate-50 dark:border-white/[0.07] dark:bg-[#0E1520]'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tabular font-medium text-slate-900 dark:text-[#EEF2F6]">
                    {c.id}
                  </span>
                  <span className="text-slate-700 dark:text-[#EEF2F6]">
                    {revealed ? `— ${c.identity.realName}` : '— [Identity locked]'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-[#A3B1C2]">
                  {revealed
                    ? `${c.identity.college} · ${c.identity.collegeTier} · CGPA ${c.identity.cgpa}`
                    : 'College name, tier, and CGPA remain sealed until Reveal Gate confirmation'}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <EvidenceBadge status={c.evidenceStatus} />
                <span
                  className={`font-mono-tabular text-xs font-medium ${
                    c.shortlisted
                      ? 'text-[#064E3B] dark:text-emerald-300'
                      : 'text-slate-600 dark:text-[#A3B1C2]'
                  }`}
                >
                  {c.rubricScore}/100 · {c.blindShortlist}
                </span>
              </div>
            </div>
          ))}
        </div>

        {revealed && (
          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs leading-relaxed text-emerald-950 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-100">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#065F46] dark:text-[#34D399]" strokeWidth={1.6} aria-hidden="true" />
            <span>
              Bias audit result: BC-101 (unranked college, CGPA 7.4) ranked #1 blindly with 5/5 tests passed and 92/100 rubric score, while BC-102 (Tier-1, CGPA 8.9) had been shortlisted by résumé screening despite passing only 2/5 tests.
            </span>
          </div>
        )}
      </section>
    </div>
  );
}
