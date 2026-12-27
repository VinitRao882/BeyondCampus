import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  Copy,
  Check,
  CheckCircle2,
  AlertTriangle,
  Send,
} from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import { verifySkillProofToken } from '../../services/proof';
import EvidenceBadge from '../../components/EvidenceBadge';

export default function ProofCard() {
  const { t } = useI18n();
  const {
    liveSession,
    ensureProofCard,
    publishLiveCandidate,
    scoresLocked,
  } = useBeyondCampus();

  const [copied, setCopied] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);

  useEffect(() => {
    ensureProofCard();
  }, [ensureProofCard]);

  const claims = liveSession.proofClaims;
  const token = liveSession.proofToken;

  const handleCopy = async () => {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  const handleVerify = async () => {
    if (!token) return;
    const result = await verifySkillProofToken(token);
    setVerifyResult(result);
  };

  if (!claims || !token) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <Link
        to="/candidate/viva"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{t.proof.backViva}</span>
      </Link>

      <div className="mt-4 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#065f46]">
            <ShieldCheck className="h-4 w-4" />
            {t.proof.headerBadge}
          </span>
          <EvidenceBadge status={claims.evidenceStatus} />
        </div>

        <h1 className="mt-4 text-2xl font-bold text-slate-900">
          {t.proof.anonymousId}: {claims.sub}
        </h1>
        <p className="mt-1 text-sm text-slate-600">{t.proof.roleSubtitle}</p>

        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-4">
          <div>
            <span className="block text-xs text-slate-500">
              {t.proof.hiddenTests}
            </span>
            <span className="font-bold text-slate-900">
              {claims.testsPassed} / {claims.testsTotal}
            </span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">
              {t.proof.rubricScore}
            </span>
            <span className="font-bold text-[#065f46]">
              {claims.rubricScore} / 100
            </span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">
              {t.proof.defenseLabel}
            </span>
            <span className="font-semibold text-slate-900">
              {claims.defenseRating}
            </span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">
              {t.proof.issuedLabel}
            </span>
            <span className="font-medium text-slate-700">
              {new Date(claims.issuedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
        </div>

        {/* Compact JWS Token */}
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-950 p-4 text-slate-100">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              {t.proof.tokenTitle}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>{t.proof.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>{t.proof.copyToken}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleVerify}
                className="inline-flex items-center gap-1 rounded-md bg-[#065f46] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#059669]"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{t.proof.verifyToken}</span>
              </button>
            </div>
          </div>
          <p className="mt-2 break-all font-mono text-[11px] leading-relaxed text-slate-300">
            {token}
          </p>
        </div>

        {verifyResult && (
          <div
            className={`mt-3 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              verifyResult.valid
                ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                : 'border-amber-300 bg-amber-50 text-amber-950'
            }`}
          >
            {verifyResult.valid ? (
              <>
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#059669]" />
                <span>{t.proof.verifySuccess}</span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                <span>{verifyResult.reason || t.proof.verifyFail}</span>
              </>
            )}
          </div>
        )}

        {/* Publish to Blind Review Queue */}
        <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          {liveSession.publishedToReview ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-emerald-950">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#059669]" />
                <span>{t.proof.publishedNote}</span>
              </span>
              <Link
                to="/reviewer/console"
                className="inline-flex items-center gap-1 font-bold text-[#065f46] hover:underline"
              >
                <span>{t.proof.goReviewer}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-emerald-950">
                Send this blind Proof Card ({claims.sub}) into the Reviewer &amp;
                Recruiter demo pipeline.
              </span>
              <button
                type="button"
                disabled={scoresLocked}
                onClick={publishLiveCandidate}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#065f46] px-4 py-2 text-xs font-semibold text-white hover:bg-[#059669] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{t.proof.publishReview}</span>
              </button>
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap justify-between gap-2">
          <Link
            to="/"
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            {t.proof.backHome}
          </Link>
          <Link
            to="/reviewer/console"
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <span>{t.proof.goReviewer}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
