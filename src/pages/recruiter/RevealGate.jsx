import { useState } from 'react';
import { Lock, Unlock, ShieldCheck, RotateCcw } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import { useAuth } from '../../context/AuthContext';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import { USE_MOCK_API } from '../../services/api';
import EvidenceBadge from '../../components/EvidenceBadge';

export default function RevealGate() {
  const { t, l } = useI18n();
  const { role } = useAuth();
  const rc = t.recruiter;
  const {
    candidates,
    scoresLocked,
    identitiesRevealed,
    auditLog,
    lockScores,
    revealIdentities,
    resetDemoWorkflow,
  } = useBeyondCampus();
  const [confirmedLock, setConfirmedLock] = useState(scoresLocked);
  const [revealing, setRevealing] = useState(false);
  const [revealError, setRevealError] = useState('');

  const ordered = [...candidates].sort((a, b) => a.blindRank - b.blindRank);
  const canReset = USE_MOCK_API || role === 'reviewer' || role === 'admin';

  const handleUnlock = async () => {
    if (!confirmedLock || revealing) return;
    setRevealing(true);
    setRevealError('');
    try {
      if (!scoresLocked) await lockScores();
      await revealIdentities('Final interview panel shortlist');
    } catch (err) {
      setRevealError(err.message || 'Could not unlock Reveal Gate.');
    } finally {
      setRevealing(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-6 sm:px-6 lg:px-8">
      <section className="bc-enter lg-card rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e0dcd4] pb-5 dark:border-[#34312e]">
          <div>
            <h1 className="font-display flex items-center gap-2 text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">
              {identitiesRevealed ? <Unlock className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" /> : <Lock className="h-5 w-5 text-[#575757] dark:text-[#7a7a7a]" strokeWidth={1.5} aria-hidden="true" />}
              <span>{rc.revealTitle}</span>
            </h1>
            <p className="mt-1 text-xs text-[#464646] dark:text-[#8f8f8f]">{rc.revealSubtitle}</p>
          </div>

          <div className="flex items-center gap-2">
            {identitiesRevealed && canReset && (
              <button type="button" onClick={resetDemoWorkflow} className="lg-pill inline-flex h-9 items-center gap-1.5 px-4 text-xs font-medium">
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>{rc.relockReset}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleUnlock}
              disabled={identitiesRevealed || !confirmedLock || revealing}
              className="lg-pill-primary inline-flex h-9 items-center gap-1.5 px-5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Unlock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>{identitiesRevealed ? rc.identitiesRevealedBtn : revealing ? 'Unlocking…' : rc.lockRevealBtn}</span>
            </button>
          </div>
        </div>

        {revealError && (
          <p role="alert" className="mt-4 rounded-lg border border-dashed border-[#ca4713] bg-[#fbdfd4]/70 px-3 py-2 text-xs font-medium text-[#652309] dark:border-[#ef7f53] dark:bg-[#321205] dark:text-[#f7bfa9]">
            {revealError}
          </p>
        )}

        {!identitiesRevealed && (
          <label className="lg-well mt-5 flex cursor-pointer items-start gap-3 rounded-lg p-3.5 text-xs text-[#343434] dark:text-[#a7a7a7]">
            <input type="checkbox" checked={confirmedLock || scoresLocked} onChange={(e) => setConfirmedLock(e.target.checked)} className="mt-0.5 h-3.5 w-3.5 accent-[#eb5e28]" />
            <span>{rc.confirmPledge}</span>
          </label>
        )}

        <div className="mt-5 space-y-2.5">
          {ordered.map((c) => {
            const identity = c.identity;
            const showIdentity = identitiesRevealed && identity;
            return (
              <div
                key={c.id}
                className={`flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4 text-sm ${
                  identitiesRevealed && c.shortlisted ? 'border-[#eb5e28] bg-[#fbdfd4]/45 dark:border-[#eb5e28] dark:bg-[#321205]/50' : 'border-[#e0dcd4] bg-[#fffefc] dark:border-[#34312e] dark:bg-[#161615]'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-tabular font-semibold text-[#000000] dark:text-[#e4e4e4]">{c.id}</span>
                    <span className="text-[13px] text-[#464646] dark:text-[#a7a7a7]">{showIdentity ? l(identity.realName) : rc.identityLockedBracket}</span>
                  </div>
                  <p className="mt-1 text-xs text-[#575757] dark:text-[#7a7a7a]">
                    {showIdentity ? `${l(identity.college)} · ${l(identity.collegeTier)} · ${rc.cgpaLabel} ${identity.cgpa}` : rc.collegeSealed}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <EvidenceBadge status={c.evidenceStatus} />
                  <span className="font-mono-tabular text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">{c.rubricScore}/100 · {l(c.blindShortlist)}</span>
                </div>
              </div>
            );
          })}
        </div>

        {identitiesRevealed && (
          <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-[#f39f7e] bg-[#fbdfd4]/50 p-3.5 text-xs leading-relaxed text-[#652309] dark:border-[#97350e] dark:bg-[#321205]/60 dark:text-[#f7bfa9]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
            <span>{rc.biasAuditText}</span>
          </div>
        )}

        {auditLog.length > 0 && (
          <div className="mt-5 border-t border-[#e0dcd4] pt-4 dark:border-[#34312e]">
            <h2 className="text-xs font-semibold text-[#575757] dark:text-[#7a7a7a]">{rc.auditLogTitle}</h2>
            <ul className="mt-2 space-y-1.5 text-xs text-[#464646] dark:text-[#a7a7a7]">
              {auditLog.slice(0, 6).map((entry) => (
                <li key={entry.id} className="lg-well flex items-center justify-between gap-2 rounded-lg px-3 py-1.5">
                  <span>{l(entry.action)}</span>
                  <span className="font-mono-tabular text-[11px]">{new Date(entry.timestamp).toLocaleTimeString()}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
