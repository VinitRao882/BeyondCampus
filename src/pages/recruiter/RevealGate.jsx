import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Unlock, ArrowLeft, CheckCircle2, RotateCcw, ShieldCheck } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import EvidenceBadge from '../../components/EvidenceBadge';

export default function RevealGate() {
  const { t } = useI18n();
  const {
    candidates,
    scoresLocked,
    lockedAt,
    identitiesRevealed,
    revealedAt,
    auditLog,
    lockScores,
    revealIdentities,
    resetDemoWorkflow,
  } = useBeyondCampus();

  const [reason, setReason] = useState('Final interview panel shortlist');

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/recruiter/comparison"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Comparison</span>
        </Link>
        <button
          type="button"
          onClick={resetDemoWorkflow}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{t.reviewer.resetDemo}</span>
        </button>
      </div>

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
              {identitiesRevealed ? (
                <Unlock className="h-6 w-6 text-[#059669]" />
              ) : (
                <Lock className="h-6 w-6 text-slate-700" />
              )}
              <span>{t.recruiter.revealTitle}</span>
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {t.recruiter.revealSubtitle}
            </p>
          </div>
        </div>

        {/* Two-Step Integrity Controls */}
        <div className="mt-6 grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                1 · Immutable Freeze
              </span>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {t.recruiter.step1}
              </p>
              {lockedAt && (
                <p className="mt-1 text-xs text-emerald-700">
                  Locked at {new Date(lockedAt).toLocaleTimeString()}
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={scoresLocked}
              onClick={lockScores}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
                scoresLocked
                  ? 'bg-emerald-50 text-[#065f46] ring-1 ring-emerald-200'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              {scoresLocked ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{t.recruiter.step1Done}</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  <span>{t.recruiter.step1}</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                2 · Audited Reveal
              </span>
              <label
                htmlFor="reveal-reason"
                className="mt-1 block text-xs font-medium text-slate-600"
              >
                {t.recruiter.reasonLabel}
              </label>
              <input
                id="reveal-reason"
                type="text"
                disabled={identitiesRevealed}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 disabled:bg-slate-100"
              />
              {revealedAt && (
                <p className="mt-1 text-xs text-emerald-700">
                  Revealed at {new Date(revealedAt).toLocaleTimeString()}
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={!scoresLocked || identitiesRevealed}
              onClick={() => revealIdentities(reason)}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
                identitiesRevealed
                  ? 'bg-emerald-50 text-[#065f46] ring-1 ring-emerald-200'
                  : 'bg-[#065f46] text-white hover:bg-[#059669] disabled:cursor-not-allowed disabled:opacity-40'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              <span>
                {identitiesRevealed ? t.recruiter.step2Done : t.recruiter.step2}
              </span>
            </button>
          </div>
        </div>

        {/* Candidate Identity Vault List */}
        <div className="mt-6 space-y-3">
          {candidates.map((c) => (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-bold text-slate-900">
                    {c.id}{' '}
                    {identitiesRevealed
                      ? `— ${c.identity.realName}`
                      : `— [${t.recruiter.identityLocked}]`}
                  </p>
                  <EvidenceBadge status={c.evidenceStatus} />
                </div>
                <p className="mt-0.5 text-xs text-slate-600">
                  {identitiesRevealed
                    ? `${c.identity.college} (${c.identity.collegeTier}) · CGPA ${c.identity.cgpa}`
                    : t.recruiter.collegeHidden}
                </p>
              </div>
              <div className="text-right">
                <span className="block text-xs text-slate-500">
                  Rubric {c.rubricScore}/100
                </span>
                <span className="font-semibold text-[#065f46]">
                  {c.blindShortlist}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Audit Log */}
        {auditLog.length > 0 && (
          <div className="mt-6 border-t border-slate-100 pt-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t.recruiter.auditTitle}
            </h2>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
              {auditLog.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5"
                >
                  <span>{entry.action}</span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {new Date(entry.timestamp).toLocaleTimeString()}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
