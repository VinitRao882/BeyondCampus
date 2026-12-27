import { useEffect, useState } from 'react';
import { Lock, Unlock, ShieldCheck } from 'lucide-react';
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

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-6 sm:px-6 lg:px-8">
      <section className="bc-enter rounded-xl border border-[#E4E4E7] bg-white p-6 dark:border-[#222226] dark:bg-[#141417]">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E4E7] pb-5 dark:border-[#222226]">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-medium tracking-[-0.02em] text-[#18181B] dark:text-[#F4F4F5]">
              {revealed ? (
                <Unlock className="h-5 w-5 text-[#059669] dark:text-[#10B981]" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Lock className="h-5 w-5 text-[#64748B] dark:text-[#8A8A93]" strokeWidth={1.5} aria-hidden="true" />
              )}
              <span>Reveal Gate</span>
            </h1>
            <p className="mt-1 text-xs text-[#64748B] dark:text-[#8A8A93]">
              Lock blind rubric scores before exposing candidate names, colleges, and CGPA
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!revealed && !confirmedLock) return;
              setRevealed((prev) => !prev);
            }}
            disabled={!revealed && !confirmedLock}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#18181B] px-4 text-xs font-medium text-white transition-colors hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[#F4F4F5] dark:text-[#0A0A0B] dark:hover:bg-white"
          >
            {revealed ? (
              <>
                <Lock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Re-lock</span>
              </>
            ) : (
              <>
                <Unlock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Reveal identities</span>
              </>
            )}
          </button>
        </div>

        {!revealed && (
          <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] p-3.5 text-xs text-[#64748B] dark:border-[#222226] dark:bg-[#111113] dark:text-[#8A8A93]">
            <input
              type="checkbox"
              checked={confirmedLock}
              onChange={(e) => setConfirmedLock(e.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 rounded border-[#D4D4D8] accent-[#059669] dark:border-[#32323A] dark:accent-[#10B981]"
            />
            <span>
              I confirm blind rubric scores and shortlist decisions are finalized before revealing identity data
            </span>
          </label>
        )}

        <div className="mt-5 space-y-2.5">
          {ordered.map((c) => (
            <div
              key={c.id}
              className={`flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4 text-sm ${
                revealed && c.shortlisted
                  ? 'border-[#059669]/35 bg-[#059669]/5 dark:border-[#10B981]/35 dark:bg-[#10B981]/5'
                  : 'border-[#E4E4E7] bg-[#F6F6F7] dark:border-[#222226] dark:bg-[#111113]'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tabular font-medium text-[#18181B] dark:text-[#F4F4F5]">
                    {c.id}
                  </span>
                  <span className="text-[13px] text-[#64748B] dark:text-[#8A8A93]">
                    {revealed ? c.identity.realName : '[Identity locked]'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#64748B] dark:text-[#8A8A93]">
                  {revealed
                    ? `${c.identity.college} · ${c.identity.collegeTier} · CGPA ${c.identity.cgpa}`
                    : 'College name, tier, and CGPA remain sealed'}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <EvidenceBadge status={c.evidenceStatus} />
                <span
                  className={`font-mono-tabular text-xs font-medium ${
                    c.shortlisted
                      ? 'text-[#059669] dark:text-[#10B981]'
                      : 'text-[#64748B] dark:text-[#8A8A93]'
                  }`}
                >
                  {c.rubricScore}/100 · {c.blindShortlist}
                </span>
              </div>
            </div>
          ))}
        </div>

        {revealed && (
          <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-[#059669]/25 bg-[#059669]/10 p-3.5 text-xs leading-relaxed text-[#064E3B] dark:border-[#10B981]/25 dark:bg-[#10B981]/10 dark:text-[#A7F3D0]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
            <span>
              Bias audit: BC-101 (Unranked college, CGPA 7.4) ranked #1 blindly with 5/5 tests passed and 92/100 rubric score, while BC-102 (Tier-1, CGPA 8.9) passed 2/5 tests despite being shortlisted by résumé screening.
            </span>
          </div>
        )}
      </section>
    </div>
  );
}
