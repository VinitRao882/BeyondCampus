import ReviewRoundPicker from '../../components/ReviewRoundPicker';
import TeachBackEvidence from '../../components/TeachBackEvidence';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ShieldCheck, AlertTriangle, CheckCircle2, Lock, RotateCcw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { USE_MOCK_API } from '../../services/api';
import { canReview, isReviewer, assessmentSource } from '../../services/workflowRules';
import { useI18n } from '../../hooks/useI18n';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import EvidenceBadge from '../../components/EvidenceBadge';
import ScoreRing from '../../components/ScoreRing';
import RoleProvisioning from './RoleProvisioning';

export default function Console() {
  const { t, l, lang } = useI18n();
  const r = t.reviewer;
  const { pathname } = useLocation();
  const { role } = useAuth();
  const [error, setError] = useState('');
  const {
    candidates,
    shortlistCutoff: cutoff,
    scoresLocked, canManageScores, roundId, setShortlistCutoff, lockScores,
    auditLog,
    updateReviewerDecision,
    resetDemoWorkflow,
  } = useBeyondCampus();
  const [draftCutoff, setDraftCutoff] = useState(cutoff);
  const [busy, setBusy] = useState(false);
  useEffect(() => setDraftCutoff(cutoff), [cutoff, roundId]);
  const tr = (en, hi) => lang === 'hi' ? hi : en;
  async function manageScores(action) {
    if (!canManageScores || scoresLocked || busy) return;
    if (action === 'lock' && !window.confirm(tr('Close this shared assessment to all new review submissions and decisions?', 'इस साझा मूल्यांकन में नए समीक्षा सबमिशन और निर्णय बंद करें?'))) return;
    setBusy(true); setError('');
    try { if (action === 'lock') await lockScores(); else await setShortlistCutoff(draftCutoff); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  const [selectedId, setSelectedId] = useState('BC-103');

  const activeCandidate = candidates.find((c) => c.id === selectedId) || candidates[0] || null;
  const activeStatus = activeCandidate ? activeCandidate.evidenceStatus : 'verified';
  const handleDecision = async (candidateId, status) => {
    if (!canReview(role, scoresLocked)) return;
    setError('');
    try { await updateReviewerDecision(candidateId, status, ''); }
    catch (err) { setError(err.message); }
  };

  const flaggedCount = candidates.filter((c) => c.evidenceStatus === 'flagged').length;
  const clearedCount = candidates.filter((c) => c.evidenceStatus === 'cleared').length;
  const verifiedCount = candidates.filter((c) => c.evidenceStatus === 'verified').length;

  const kpis = [
    { label: r.kpiSubmissions, value: String(candidates.length).padStart(2, '0'), delta: r.kpiActiveCohort },
    { label: r.kpiVerifiedClean, value: String(verifiedCount).padStart(2, '0'), delta: r.kpiNoFlags },
    { label: r.kpiClearedLive, value: String(clearedCount).padStart(2, '0'), delta: r.kpiHumanApproved },
    { label: r.kpiActiveFlags, value: String(flaggedCount).padStart(2, '0'), delta: `${r.cutoffLabel} ${cutoff}` },
  ];

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
      <ReviewRoundPicker />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">{t.shell.routes[pathname] || t.shell.navItems.reviewer}</h1>
          <p className="mt-1 text-xs text-[#464646] dark:text-[#8f8f8f]">{r.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          {isReviewer(role) && USE_MOCK_API && <button type="button" onClick={() => { if (window.confirm("Reset cohort benchmark data and submissions?")) resetDemoWorkflow().catch(err => setError(err.message)); }} className="lg-pill inline-flex h-8 items-center gap-1.5 px-3 text-[11px] font-medium">
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>{r.resetBtn}</span>
          </button>}
          {isReviewer(role) && !USE_MOCK_API && <a href="#manage-roles" className="lg-pill px-3 py-2 text-xs">{lang === 'hi' ? 'भूमिकाएँ प्रबंधित करें' : 'Manage roles'}</a>}
          <span className="lg-well font-mono-tabular rounded-full px-3 py-1 text-[11px] font-medium text-[#343434] dark:text-[#a7a7a7]">{r.cutoffLabel} {cutoff}</span>
        </div>
      </div>

      {!USE_MOCK_API && canManageScores && <section className="lg-card mt-4 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <label className="text-xs font-semibold" htmlFor="shared-cutoff">{tr('Shared assessment cutoff', 'साझा मूल्यांकन कटऑफ')}</label>
        <input id="shared-cutoff" type="number" min="40" max="95" value={draftCutoff} onChange={e => setDraftCutoff(Number(e.target.value))} disabled={busy || scoresLocked} className="lg-well w-20 rounded-lg p-2 text-sm"/>
        <button type="button" disabled={busy || scoresLocked || draftCutoff === cutoff || !Number.isInteger(draftCutoff) || draftCutoff < 40 || draftCutoff > 95} onClick={() => manageScores('cutoff')} className="lg-pill px-3 py-2 text-xs disabled:opacity-45">{tr('Save cutoff', 'कटऑफ सेव करें')}</button>
        <button type="button" disabled={busy || scoresLocked} onClick={() => manageScores('lock')} className="lg-pill-primary px-3 py-2 text-xs disabled:opacity-45">{scoresLocked ? tr('Scores locked','स्कोर लॉक हैं') : tr('Lock scores', 'स्कोर लॉक करें')}</button>
      </section>}
      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
      <section className="bc-enter mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="bc-dash-card rounded-xl p-5">
            <p className="text-xs font-medium text-[#575757] dark:text-[#7a7a7a]">{k.label}</p>
            <p className="font-display tabular-nums mt-2 text-[32px] font-semibold leading-none tracking-[-0.03em] text-[#000000] dark:text-[#e4e4e4]">{k.value}</p>
            <p className="font-mono-tabular mt-2.5 text-[11px] font-medium text-[#464646] dark:text-[#8f8f8f]">{k.delta}</p>
          </div>
        ))}
      </section>

      <div className="bc-enter bc-delay-1 mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="lg-card rounded-xl p-5 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[13px] font-semibold text-[#000000] dark:text-[#e4e4e4]">{r.reviewQueue}</h2>
            <span className="font-mono-tabular text-[11px] text-[#575757] dark:text-[#7a7a7a]">{String(candidates.length).padStart(2, '0')}</span>
          </div>

          <ul className="mt-4 space-y-2">
            {candidates.map((c) => {
              const status = c.evidenceStatus;
              const isSelected = activeCandidate?.id === c.id;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                      isSelected
                        ? 'border-[#eb5e28] bg-[#fbdfd4]/45 dark:border-[#eb5e28] dark:bg-[#321205]/55'
                        : 'border-[#e0dcd4] bg-[#fffefc] hover:bg-[#f5f3f1] dark:border-[#34312e] dark:bg-[#161615] dark:hover:bg-[#252422]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-[14px] font-semibold tracking-[-0.015em] text-[#000000] dark:text-[#e4e4e4]">{c.id}</span>
                      <EvidenceBadge status={status} />
                    </div>
                    <p className="font-mono-tabular mt-1.5 text-[12px] text-[#464646] dark:text-[#8f8f8f]">
                      {c.testsPassed}/{c.testsTotal} {r.testsUnit} · {c.rubricScore}/100 · {r.maxPasteShort} {c.telemetry.maxPasteLength}c · {assessmentSource(c, USE_MOCK_API)}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {activeCandidate && (
          <section className="lg-card rounded-xl p-6 lg:col-span-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e0dcd4] pb-4 dark:border-[#34312e]">
              <div className="flex items-center gap-3.5">
                <ScoreRing score={activeCandidate.rubricScore} max={100} size={60} strokeWidth={5} tone={activeCandidate.rubricScore >= cutoff ? 'emerald' : activeStatus === 'cleared' ? 'sky' : 'amber'} />
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-lg font-semibold text-[#000000] dark:text-[#e4e4e4]">{activeCandidate.id}</h2>
                    <span className="text-xs text-[#575757] dark:text-[#7a7a7a]">{l(activeCandidate.label)}</span>
                  </div>
                  <p className="text-xs text-[#575757] dark:text-[#7a7a7a]">{r.identitySealed}</p>
                </div>
              </div>
              <EvidenceBadge status={activeStatus} />
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="lg-well rounded-lg p-3.5">
                <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">{r.keystrokes}</span>
                <span className="font-mono-tabular mt-1 block text-xl font-semibold text-[#000000] dark:text-[#e4e4e4]">{activeCandidate.telemetry.keystrokesTotal}</span>
              </div>
              <div className={`rounded-lg border p-3.5 ${activeCandidate.telemetry.maxPasteLength > 40 ? 'border-dashed border-[#ca4713] bg-[#fbdfd4]/45 dark:border-[#ef7f53] dark:bg-[#321205]/45' : 'lg-well'}`}>
                <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">{r.maxPaste}</span>
                <span className="font-mono-tabular mt-1 block text-xl font-semibold text-[#000000] dark:text-[#e4e4e4]">{activeCandidate.telemetry.maxPasteLength}c</span>
              </div>
              <div className="lg-well rounded-lg p-3.5">
                <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">{r.tabSwitches}</span>
                <span className="font-mono-tabular mt-1 block text-xl font-semibold text-[#000000] dark:text-[#e4e4e4]">{String(activeCandidate.telemetry.tabSwitches).padStart(2, '0')}</span>
              </div>
            </div>

            <div className="mt-5">
              <h3 className="text-xs font-medium text-[#575757] dark:text-[#7a7a7a]">{r.flaggedEvents}</h3>
              {activeCandidate.telemetry.flaggedEvents.length === 0 ? (
                <p className="lg-well mt-2 rounded-lg px-3.5 py-2.5 text-xs text-[#575757] dark:text-[#7a7a7a]">{r.noFlaggedEvents}</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {activeCandidate.telemetry.flaggedEvents.map((ev) => (
                    <li key={ev.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-[#ca4713] bg-[#fbdfd4]/45 px-3.5 py-2.5 text-xs text-[#652309] dark:border-[#ef7f53] dark:bg-[#321205]/45 dark:text-[#f7bfa9]">
                      <span>{l(ev.reason)}</span>
                      <span className="font-mono-tabular font-semibold">{ev.chars} {r.charsUnit}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-5">
              <h3 className="text-xs font-medium text-[#575757] dark:text-[#7a7a7a]">{r.redactedSummary} · {l(activeCandidate.defenseRating)}</h3>
              <p className="lg-well mt-2 rounded-lg p-3.5 text-[13px] leading-relaxed text-[#000000] dark:text-[#d6d6d6]">{l(activeCandidate.vivaSummary)}</p>
                          <TeachBackEvidence candidate={activeCandidate} detailed />
              <p className="mt-2 text-xs text-[#575757] dark:text-[#7a7a7a]">{r.reviewerNoteLabel}: {l(activeCandidate.reviewerDecision.note)}</p>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#e0dcd4] pt-4 dark:border-[#34312e]">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#575757] dark:text-[#7a7a7a]">
                {scoresLocked && <Lock className="h-3 w-3 text-[#ca4713]" aria-hidden="true" />}
                <span>{!isReviewer(role) ? "Read-only · Reviewer approval required" : scoresLocked ? r.lockedReveal : r.syncedOverride}</span>
              </span>
              {isReviewer(role) && <div className="flex flex-wrap items-center gap-2">
                <button type="button" disabled={scoresLocked} onClick={() => handleDecision(activeCandidate.id, 'cleared')} className="lg-pill-sky inline-flex h-8 items-center gap-1.5 px-3.5 text-xs font-semibold disabled:opacity-45">
                  <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>{r.clearFlag}</span>
                </button>
                <button type="button" disabled={scoresLocked} onClick={() => handleDecision(activeCandidate.id, 'flagged')} className="lg-pill-amber inline-flex h-8 items-center gap-1.5 px-3.5 text-xs font-semibold disabled:opacity-45">
                  <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>{r.upholdFlag}</span>
                </button>
                <button type="button" disabled={scoresLocked} onClick={() => handleDecision(activeCandidate.id, 'verified')} className="lg-pill-primary inline-flex h-8 items-center gap-1.5 px-3.5 text-xs font-semibold disabled:opacity-45">
                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>{r.markVerified}</span>
                </button>
              </div>}
            </div>
          </section>
        )}
      </div>
      {isReviewer(role) && <div id="manage-roles" className="scroll-mt-24"><RoleProvisioning /></div>}

      {auditLog?.length > 0 && (
        <section className="bc-enter lg-card mt-4 rounded-xl p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">
              {lang === 'hi' ? 'ऑडिट लॉग और निर्णय इतिहास' : 'Audit Log & Decision Trail'}
            </h2>
            <span className="font-mono-tabular text-[11px] text-[#575757] dark:text-[#7a7a7a]">{auditLog.length}</span>
          </div>
          <ul className="mt-3 space-y-1.5 text-xs text-[#464646] dark:text-[#a7a7a7]">
            {auditLog.slice(0, 8).map((entry) => (
              <li key={entry.id} className="lg-well flex items-center justify-between gap-3 rounded-lg px-3.5 py-2">
                <span>{l(entry.action)}</span>
                <span className="font-mono-tabular shrink-0 text-[11px]">{new Date(entry.timestamp).toLocaleTimeString()}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
