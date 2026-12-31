import ReviewRoundPicker from '../../components/ReviewRoundPicker';
import { useState, useEffect } from 'react';
import { Lock, Unlock, ShieldCheck, RotateCcw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../hooks/useI18n';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import { nextRevealAction } from '../../services/workflowRules';
import EvidenceBadge from '../../components/EvidenceBadge';

export default function RevealGate() {
  const { t, l, lang } = useI18n();
  const { role } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const rc = t.recruiter;
  const {
    candidates,
    scoresLocked,
    identitiesRevealed,
    auditLog,
    lockScores,
    revealIdentities,
    relockIdentities, roundId, roundReady, historical,
  } = useBeyondCampus();
  const [confirmedLock, setConfirmedLock] = useState(false);
  useEffect(() => { setConfirmedLock(false); setError(''); }, [roundId]);

  const ordered = [...candidates].sort((a, b) => a.blindRank - b.blindRank);

  const handleUnlock = async () => {
    const action = nextRevealAction({scoresLocked, identitiesRevealed, confirmed: confirmedLock, role, busy});
    if (!action) return;
    setBusy(true); setError('');
    try {
      if (action === 'lock') {
        await lockScores();
        setConfirmedLock(false);
        return;
      }
      await revealIdentities('Final interview panel shortlist');
      setConfirmedLock(false);
    }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const handleRelock = async () => {
    setBusy(true); setError('');
    try { await relockIdentities(); setConfirmedLock(false); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-6 sm:px-6 lg:px-8">
      <ReviewRoundPicker />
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
            {identitiesRevealed && role === 'recruiter' && (
              <button type="button" disabled={busy || !roundReady || historical} onClick={handleRelock} className="lg-pill inline-flex h-9 items-center gap-1.5 px-4 text-xs font-medium">
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>{lang === 'hi' ? 'पहचान फिर लॉक करें' : 'Re-lock identities'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleUnlock}
              disabled={busy || !roundReady || historical || role !== 'recruiter' || identitiesRevealed || !confirmedLock}
              className="lg-pill-primary inline-flex h-9 items-center gap-1.5 px-5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Unlock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>{identitiesRevealed ? rc.identitiesRevealedBtn : scoresLocked ? (lang === 'hi' ? 'पहचान दिखाएँ' : 'Reveal identities') : (lang === 'hi' ? 'स्कोर लॉक करें' : 'Lock scores')}</span>
            </button>
          </div>
        </div>

        <p className="mt-4 text-xs font-medium" role="status">{scoresLocked
          ? (lang === 'hi' ? 'स्कोर लॉक हैं। पहचान दिखाना एक अलग कार्रवाई है।' : 'Scores are locked. Revealing identities is a separate action.')
          : (lang === 'hi' ? 'पहचान दिखाने से पहले स्कोर और चयन सूची तय करें।' : 'Finalize scores and shortlist before revealing identities.')}</p>
        <p role="status" className="mt-3 rounded-lg bg-[#fbdfd4]/60 p-3 text-sm text-[#652309] dark:bg-[#321205] dark:text-[#f7bfa9]">{lang === 'hi' ? 'चेतावनी: स्कोर लॉक करने पर इस मूल्यांकन में सभी उम्मीदवारों के नए समीक्षा सबमिशन और समीक्षकों के निर्णय बंद हो जाते हैं। पहचान फिर लॉक करने से स्कोर नहीं खुलते।' : 'Important: locking scores closes this assessment only for all new review submissions and reviewer decisions. Re-locking identities does not reopen the round.'}</p>
        {!identitiesRevealed && (
          <label className="lg-well mt-5 flex cursor-pointer items-start gap-3 rounded-lg p-3.5 text-xs text-[#343434] dark:text-[#a7a7a7]">
            <input type="checkbox" checked={confirmedLock} onChange={(e) => setConfirmedLock(e.target.checked)} className="mt-0.5 h-3.5 w-3.5 accent-[#eb5e28]" />
            <span>{scoresLocked
              ? (lang === 'hi' ? 'स्कोर लॉक हैं। मैं उम्मीदवारों की पहचान देखने की पुष्टि करता हूँ।' : 'Scores are locked. I confirm that I want to reveal candidate identities.')
              : rc.confirmPledge}</span>
          </label>
        )}

        {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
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
                    {showIdentity
                      ? `${l(identity.college)} · ${l(identity.collegeTier)}${identity.graduationYear ? ` (${identity.graduationYear})` : ''} · ${rc.cgpaLabel} ${identity.cgpa}${identity.city ? ` · ${identity.city}` : ''}`
                      : rc.collegeSealed}
                  </p>
                  {showIdentity && Array.isArray(identity.skills) && identity.skills.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {identity.skills.slice(0, 6).map((sk) => (
                        <span key={sk} className="lg-well rounded-full px-2 py-0.5 text-[10px] font-medium text-[#403d39] dark:text-[#ccc5b9]">
                          {sk}
                        </span>
                      ))}
                    </div>
                  )}
                  {showIdentity && typeof identity.portfolioUrl === 'string' && /^https?:\/\//i.test(identity.portfolioUrl) && (
                    <a
                      href={identity.portfolioUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="mt-1 inline-block text-[11px] font-medium text-[#eb5e28] hover:underline dark:text-[#ef7f53]"
                    >
                      {identity.portfolioUrl}
                    </a>
                  )}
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
