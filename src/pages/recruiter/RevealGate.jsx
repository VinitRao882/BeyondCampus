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
      <section className="bc-enter lg-card rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#bcbcbc] pb-5 dark:border-[#232323]">
          <div>
            <h1 className="font-display flex items-center gap-2 text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">
              {revealed ? <Unlock className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" /> : <Lock className="h-5 w-5 text-[#575757] dark:text-[#7a7a7a]" strokeWidth={1.5} aria-hidden="true" />}
              <span>Reveal Gate</span>
            </h1>
            <p className="mt-1 text-xs text-[#464646] dark:text-[#8f8f8f]">Lock blind rubric scores before exposing candidate names, colleges, and CGPA</p>
          </div>

          <button
            type="button"
            onClick={() => { if (!revealed && !confirmedLock) return; setRevealed((prev) => !prev); }}
            disabled={!revealed && !confirmedLock}
            className="lg-pill-primary inline-flex h-9 items-center gap-1.5 px-5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
          >
            {revealed ? <><Lock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /><span>Re-lock</span></> : <><Unlock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /><span>Reveal identities</span></>}
          </button>
        </div>

        {!revealed && (
          <label className="lg-well mt-5 flex cursor-pointer items-start gap-3 rounded-lg p-3.5 text-xs text-[#343434] dark:text-[#a7a7a7]">
            <input type="checkbox" checked={confirmedLock} onChange={(e) => setConfirmedLock(e.target.checked)} className="mt-0.5 h-3.5 w-3.5 accent-[#000000] dark:accent-[#e4e4e4]" />
            <span>I confirm blind rubric scores and shortlist decisions are finalized before revealing identity data</span>
          </label>
        )}

        <div className="mt-5 space-y-2.5">
          {ordered.map((c) => (
            <div
              key={c.id}
              className={`flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4 text-sm ${
                revealed && c.shortlisted ? 'border-[#000000] bg-[#d6d6d6]/50 dark:border-[#e4e4e4] dark:bg-[#232323]' : 'border-[#bcbcbc] bg-[#f4f4f4] dark:border-[#232323] dark:bg-[#0b0b0b]'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tabular font-semibold text-[#000000] dark:text-[#e4e4e4]">{c.id}</span>
                  <span className="text-[13px] text-[#464646] dark:text-[#a7a7a7]">{revealed ? c.identity.realName : '[Identity locked]'}</span>
                </div>
                <p className="mt-1 text-xs text-[#575757] dark:text-[#7a7a7a]">
                  {revealed ? `${c.identity.college} · ${c.identity.collegeTier} · CGPA ${c.identity.cgpa}` : 'College name, tier, and CGPA remain sealed'}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <EvidenceBadge status={c.evidenceStatus} />
                <span className="font-mono-tabular text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">{c.rubricScore}/100 · {c.blindShortlist}</span>
              </div>
            </div>
          ))}
        </div>

        {revealed && (
          <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-[#343434] bg-[#d6d6d6]/60 p-3.5 text-xs leading-relaxed text-[#000000] dark:border-[#464646] dark:bg-[#1d1d1d] dark:text-[#e4e4e4]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
            <span>Bias audit: BC-101 (Unranked college, CGPA 7.4) ranked #1 blindly with 5/5 tests passed and 92/100 rubric score, while BC-102 (Tier-1, CGPA 8.9) passed 2/5 tests despite being shortlisted by résumé screening.</span>
          </div>
        )}
      </section>
    </div>
  );
}
