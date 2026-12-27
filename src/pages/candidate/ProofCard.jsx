import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Copy, Check, Fingerprint, QrCode, Send } from 'lucide-react';
import EvidenceBadge from '../../components/EvidenceBadge';
import StepRail from '../../components/StepRail';
import ScoreRing from '../../components/ScoreRing';
import BrandLogo from '../../components/BrandLogo';
import { useI18n } from '../../hooks/useI18n';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import { verifySkillProofToken } from '../../services/proof';

function buildMatrix(seed) {
  const size = 21;
  const grid = Array.from({ length: size }, () => Array(size).fill(false));
  const drawFinder = (r0, c0) => {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        grid[r0 + r][c0 + c] = r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4);
      }
    }
  };
  drawFinder(0, 0); drawFinder(0, size - 7); drawFinder(size - 7, 0);
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) { hash ^= seed.charCodeAt(i); hash = Math.imul(hash, 16777619); }
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if ((r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8)) continue;
      if (r === 6 || c === 6) { grid[r][c] = (r + c) % 2 === 0; continue; }
      hash ^= (r * 31 + c * 17) & 0xff; hash = Math.imul(hash, 16777619);
      grid[r][c] = (hash >>> 0) % 100 < 48;
    }
  }
  return grid;
}

function VerificationQR({ value }) {
  const matrix = useMemo(() => buildMatrix(value), [value]);
  return (
    <div className="inline-flex rounded-lg border border-[#a5a5a5] bg-[#ffffff] p-2.5 dark:border-[#343434]" title={value}>
      <svg width="108" height="108" viewBox="0 0 21 21" shapeRendering="crispEdges" role="img" aria-label={`Verification QR code for ${value}`}>
        <rect width="21" height="21" fill="#ffffff" />
        {matrix.map((row, r) => row.map((on, c) => (on ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#000000" /> : null)))}
      </svg>
    </div>
  );
}

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export default function ProofCard() {
  const { t } = useI18n();
  const { candidates, shortlistCutoff, liveSession, ensureProofCard, publishLiveCandidate, scoresLocked } = useBeyondCampus();
  const [copied, setCopied] = useState(false);
  const [verifyState, setVerifyState] = useState('idle');

  useEffect(() => {
    ensureProofCard();
  }, [ensureProofCard]);

  const claims = liveSession.proofClaims;
  const fallback = candidates[0];
  const candidateId = claims?.sub || fallback?.id || 'BC-104';
  const rubricScore = claims?.rubricScore ?? fallback?.rubricScore ?? 92;
  const testsPassed = claims?.testsPassed ?? fallback?.testsPassed ?? 5;
  const testsTotal = claims?.testsTotal ?? fallback?.testsTotal ?? 5;
  const evidenceStatus = claims?.evidenceStatus || fallback?.evidenceStatus || 'verified';
  const pasteCount = liveSession.telemetryLogs?.pasteEvents?.length ?? fallback?.telemetry?.pasteBursts ?? 0;

  const jwsToken = liveSession.proofToken || '';
  const digestHex = useMemo(() => (jwsToken.split('.')[2] || '9f8e4a71c2b031d6f8a2e5410c7b9d28a4f16e03b8c52d19'), [jwsToken]);

  const handleCopy = async () => {
    try { await navigator.clipboard.writeText(jwsToken); } catch { /* ignore */ }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleVerify = async () => {
    if (!jwsToken) return;
    const res = await verifySkillProofToken(jwsToken);
    setVerifyState(res.valid ? 'verified' : 'invalid');
  };

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">{t.proof.pageTitle}</h1>
          <p className="mt-1 text-xs text-[#464646] dark:text-[#8f8f8f]">{t.proof.pageSubtitle}</p>
        </div>
        <span className="font-mono-tabular text-xs text-[#575757] dark:text-[#7a7a7a]">RFC 7515 · SHA-256</span>
      </div>

      <StepRail current="proof" />

      <article className="bc-enter lg-card overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e0dcd4] bg-[#f5f3f1] px-6 py-3.5 dark:border-[#34312e] dark:bg-[#161615]">
          <div className="flex items-center gap-2.5 text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">
            <BrandLogo size="sm" showDivider />
            <span className="hidden text-[#575757] sm:inline dark:text-[#7a7a7a]">{t.proof.credentialSuffix}</span>
          </div>
          <EvidenceBadge status={evidenceStatus} />
        </div>

        <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-[1fr_auto] md:items-start">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-4">
              <ScoreRing score={rubricScore} max={100} size={68} strokeWidth={5} tone="emerald" />
              <div>
                <p className="text-[11px] text-[#575757] dark:text-[#7a7a7a]">{t.proof.anonymousId}</p>
                <p className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">{candidateId}</p>
                <p className="text-xs text-[#464646] dark:text-[#8f8f8f]">{t.proof.roleSubtitle}</p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="lg-well rounded-lg p-3.5">
                <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">{t.proof.hiddenTests}</span>
                <span className="font-mono-tabular mt-1 block text-lg font-semibold text-[#000000] dark:text-[#e4e4e4]">{String(testsPassed).padStart(2, '0')}/{String(testsTotal).padStart(2, '0')}</span>
              </div>
              <div className="lg-well rounded-lg p-3.5">
                <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">{t.proof.pasteBursts}</span>
                <span className="font-mono-tabular mt-1 block text-lg font-semibold text-[#000000] dark:text-[#e4e4e4]">{String(pasteCount).padStart(2, '0')}</span>
              </div>
              <div className="lg-well col-span-2 rounded-lg p-3.5 sm:col-span-1">
                <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">{t.proof.cutoff}</span>
                <span className="font-mono-tabular mt-1 block text-lg font-semibold text-[#000000] dark:text-[#e4e4e4]">{shortlistCutoff}/100</span>
              </div>
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#575757] dark:text-[#7a7a7a]">{t.proof.digestLabel}</span>
                <span className="font-mono-tabular text-[11px] font-semibold text-[#000000] dark:text-[#e4e4e4]">{digestHex.slice(0, 24)}…</span>
              </div>
              <pre className="code-editor lg-well mt-2 overflow-x-auto rounded-lg p-3 text-[11px] leading-5 text-[#111111] dark:text-[#a7a7a7]">{jwsToken}</pre>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button type="button" onClick={handleVerify} className="lg-pill-primary inline-flex h-9 items-center gap-1.5 px-4 text-xs font-semibold">
                <Fingerprint className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                <span>{verifyState === 'verified' ? t.proof.sealVerified : t.proof.verifyToken}</span>
              </button>
              <button type="button" onClick={handleCopy} className="lg-pill inline-flex h-9 items-center gap-1.5 px-4 text-xs font-medium">
                {copied ? <><Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" /><span>{t.proof.copied}</span></> : <><Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /><span>{t.proof.copyToken}</span></>}
              </button>
              <button
                type="button"
                disabled={scoresLocked || liveSession.publishedToReview}
                onClick={publishLiveCandidate}
                className="lg-pill-dark inline-flex h-9 items-center gap-1.5 px-4 text-xs font-semibold disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>{liveSession.publishedToReview ? t.proof.publishedQueue : t.proof.publishReview}</span>
              </button>
            </div>

            {verifyState === 'verified' && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{t.proof.verifySuccess} {candidateId}</span>
              </p>
            )}
          </div>

          <div className="flex flex-row items-center gap-4 md:flex-col md:text-center">
            <VerificationQR value={`beyondcampus://verify/${candidateId}/${digestHex.slice(0, 12)}`} />
            <div className="max-w-[132px]">
              <p className="inline-flex items-center gap-1 text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">
                <QrCode className="h-3.5 w-3.5 text-[#575757] dark:text-[#7a7a7a]" strokeWidth={1.5} aria-hidden="true" />
                <span>{t.proof.verifySeal}</span>
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#575757] dark:text-[#7a7a7a]">{t.proof.noPiiEncoded}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e0dcd4] bg-[#f5f3f1] px-6 py-3 text-xs dark:border-[#34312e] dark:bg-[#161615]">
          <Link to="/recruiter/comparison" className="font-semibold text-[#000000] hover:underline dark:text-[#e4e4e4]">{t.proof.openDemo}</Link>
          <Link to="/" className="text-[#575757] hover:text-[#000000] dark:text-[#7a7a7a] dark:hover:text-[#e4e4e4]">{t.proof.backHome}</Link>
        </div>
      </article>
    </div>
  );
}
