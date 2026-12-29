import { useEffect, useState } from 'react';
import { ShieldCheck, AlertTriangle, CheckCircle2, Lock, RotateCcw, UserPlus } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import { USE_MOCK_API, fetchAdminUsersApi, updateUserRoleApi } from '../../services/api';
import EvidenceBadge from '../../components/EvidenceBadge';
import ScoreRing from '../../components/ScoreRing';

export default function Console() {
  const { t, l } = useI18n();
  const r = t.reviewer;
  const {
    candidates,
    shortlistCutoff: cutoff,
    scoresLocked,
    updateReviewerDecision,
    resetDemoWorkflow,
  } = useBeyondCampus();
  const [selectedId, setSelectedId] = useState('BC-103');
  const [users, setUsers] = useState([]);
  const [targetUser, setTargetUser] = useState('');
  const [targetRole, setTargetRole] = useState('recruiter');
  const [roleSaving, setRoleSaving] = useState(false);
  const [roleFeedback, setRoleFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    if (USE_MOCK_API) return undefined;
    let active = true;
    fetchAdminUsersApi()
      .then((list) => {
        if (active && Array.isArray(list)) setUsers(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleAssignRole = async (e) => {
    e.preventDefault();
    const cleaned = targetUser.trim();
    if (!cleaned || roleSaving) return;
    setRoleSaving(true);
    setRoleFeedback({ type: '', text: '' });
    try {
      await updateUserRoleApi(cleaned, targetRole);
      setRoleFeedback({ type: 'ok', text: `Updated ${cleaned} -> ${targetRole}.` });
      const refreshed = await fetchAdminUsersApi().catch(() => null);
      if (Array.isArray(refreshed)) setUsers(refreshed);
    } catch (err) {
      setRoleFeedback({ type: 'err', text: err.message || 'Could not update user role.' });
    } finally {
      setRoleSaving(false);
    }
  };

  const activeCandidate = candidates.find((c) => c.id === selectedId) || candidates[0] || null;
  const activeStatus = activeCandidate ? activeCandidate.evidenceStatus : 'verified';
  const handleDecision = (candidateId, status) => {
    if (scoresLocked) return;
    updateReviewerDecision(candidateId, status, activeCandidate?.reviewerDecision?.note || '');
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">{r.title}</h1>
          <p className="mt-1 text-xs text-[#464646] dark:text-[#8f8f8f]">{r.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={resetDemoWorkflow} className="lg-pill inline-flex h-8 items-center gap-1.5 px-3 text-[11px] font-medium">
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>{r.resetBtn}</span>
          </button>
          <span className="lg-well font-mono-tabular rounded-full px-3 py-1 text-[11px] font-medium text-[#343434] dark:text-[#a7a7a7]">{r.cutoffLabel} {cutoff}</span>
        </div>
      </div>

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
                      {c.testsPassed}/{c.testsTotal} {r.testsUnit} · {c.rubricScore}/100 · {r.maxPasteShort} {c.telemetry.maxPasteLength}c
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
              <p className="mt-2 text-xs text-[#575757] dark:text-[#7a7a7a]">{r.reviewerNoteLabel}: {l(activeCandidate.reviewerDecision.note)}</p>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#e0dcd4] pt-4 dark:border-[#34312e]">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#575757] dark:text-[#7a7a7a]">
                {scoresLocked && <Lock className="h-3 w-3 text-[#ca4713]" aria-hidden="true" />}
                <span>{scoresLocked ? r.lockedReveal : r.syncedOverride}</span>
              </span>
              <div className="flex flex-wrap items-center gap-2">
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
              </div>
            </div>
          </section>
        )}
      </div>

      <section className="bc-enter bc-delay-2 lg-card mt-4 rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e0dcd4] pb-4 dark:border-[#34312e]">
          <div>
            <h2 className="font-display flex items-center gap-2 text-base font-semibold text-[#000000] dark:text-[#e4e4e4]">
              <UserPlus className="h-4 w-4 text-[#eb5e28]" strokeWidth={1.75} aria-hidden="true" />
              <span>Recruiter &amp; Role Provisioning</span>
            </h2>
            <p className="mt-1 text-xs text-[#575757] dark:text-[#7a7a7a]">
              Promote verified accounts (with zero candidate submissions) to Recruiter or Admin/Reviewer.
            </p>
          </div>
          <span className="lg-well font-mono-tabular rounded-full px-3 py-1 text-[11px] text-[#464646] dark:text-[#a7a7a7]">
            {USE_MOCK_API ? 'Demo mode' : `${users.length} Supabase users`}
          </span>
        </div>

        <form onSubmit={handleAssignRole} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-6">
            <label htmlFor="admin-user-identifier" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
              User Email or Supabase UUID
            </label>
            <input
              id="admin-user-identifier"
              list="admin-user-options"
              required
              value={targetUser}
              onChange={(e) => setTargetUser(e.target.value)}
              placeholder="new.recruiter@company.com or uuid"
              className="lg-input mt-1 h-9 w-full rounded-lg px-3 text-xs text-[#252422] dark:text-[#fffcf2]"
            />
            {users.length > 0 && (
              <datalist id="admin-user-options">
                {users.map((u) => (
                  <option key={u.id} value={u.email || u.id}>
                    {u.email ? `${u.email} (${u.role})` : `${u.id} (${u.role})`}
                  </option>
                ))}
              </datalist>
            )}
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="admin-role-select" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
              Assign Role
            </label>
            <select
              id="admin-role-select"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="lg-input mt-1 h-9 w-full rounded-lg px-3 text-xs text-[#252422] dark:text-[#fffcf2]"
            >
              <option value="recruiter">Recruiter</option>
              <option value="reviewer">Admin / Reviewer</option>
              <option value="candidate">Candidate</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={roleSaving || USE_MOCK_API}
              className="lg-pill-primary inline-flex h-9 w-full items-center justify-center gap-1.5 px-4 text-xs font-semibold disabled:opacity-50"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{roleSaving ? 'Updating...' : 'Update Role'}</span>
            </button>
          </div>
        </form>

        {roleFeedback.text && (
          <p
            role={roleFeedback.type === 'err' ? 'alert' : 'status'}
            className={`mt-3 rounded-lg border px-3 py-2 text-xs font-medium ${
              roleFeedback.type === 'err'
                ? 'border-dashed border-[#ca4713] bg-[#fbdfd4]/70 text-[#652309] dark:border-[#ef7f53] dark:bg-[#321205] dark:text-[#f7bfa9]'
                : 'border-[#e0dcd4] bg-[#f5f3f1] text-[#252422] dark:border-[#403d39] dark:bg-[#161615] dark:text-[#fffcf2]'
            }`}
          >
            {roleFeedback.text}
          </p>
        )}
      </section>
    </div>
  );
}
