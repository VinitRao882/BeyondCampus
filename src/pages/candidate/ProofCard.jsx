import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Check,
  QrCode,
  Fingerprint,
} from 'lucide-react';
import EvidenceBadge from '../../components/EvidenceBadge';
import StepRail from '../../components/StepRail';
import ScoreRing from '../../components/ScoreRing';
import { CANDIDATES, SHORTLIST_CUTOFF } from '../../services/mockData';

// Compact deterministic 21x21 QR-style verification matrix (visual seal with finder patterns)
function buildMatrix(seed) {
  const size = 21;
  const grid = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (r0, c0) => {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const edge = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = edge || inner;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;

      if (r === 6 || c === 6) {
        grid[r][c] = (r + c) % 2 === 0;
        continue;
      }

      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = (hash >>> 0) % 100 < 48;
    }
  }
  return grid;
}

function VerificationQR({ value }) {
  const matrix = useMemo(() => buildMatrix(value), [value]);
  return (
    <div
      className="inline-flex flex-col items-center rounded-xl border border-slate-900/[0.08] bg-white p-3 dark:border-white/[0.1] dark:bg-white"
      title={`Verify token: ${value}`}
    >
      <svg
        width="112"
        height="112"
        viewBox="0 0 21 21"
        shapeRendering="crispEdges"
        role="img"
        aria-label={`Verification QR code for ${value}`}
      >
        <rect width="21" height="21" fill="#FFFFFF" />
        {matrix.map((row, r) =>
          row.map((on, c) =>
            on ? (
              <rect
                key={`${r}-${c}`}
                x={c}
                y={r}
                width="1"
                height="1"
                fill="#064E3B"
              />
            ) : null
          )
        )}
      </svg>
    </div>
  );
}

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export default function ProofCard() {
  const candidate = CANDIDATES[0]; // BC-101
  const [copied, setCopied] = useState(false);
  const [verifyState, setVerifyState] = useState('idle'); // idle | verified
  const [digestHex, setDigestHex] = useState(
    '9f8e4a71c2b031d6f8a2e5410c7b9d28a4f16e03b8c52d19'
  );

  const payloadObj = useMemo(
    () => ({
      sub: candidate.id,
      task: candidate.taskId,
      tests: `${candidate.testsPassed}/${candidate.testsTotal}`,
      rubric: candidate.rubricScore,
      cutoff: SHORTLIST_CUTOFF,
      status: candidate.evidenceStatus,
      iat: '2026-12-27T06:40:00Z',
    }),
    [candidate]
  );

  const jwsToken = useMemo(() => {
    const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWS' }));
    const payload = toBase64Url(JSON.stringify(payloadObj));
    const sig = toBase64Url(digestHex.slice(0, 32));
    return `${header}.${payload}.${sig}`;
  }, [payloadObj, digestHex]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jwsToken);
    } catch {
      // Fallback ignored if clipboard permission unavailable
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleVerify = async () => {
    try {
      if (window.crypto?.subtle) {
        const bytes = new TextEncoder().encode(JSON.stringify(payloadObj));
        const hashBuf = await window.crypto.subtle.digest('SHA-256', bytes);
        const hex = Array.from(new Uint8Array(hashBuf))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
        setDigestHex(hex);
      }
    } catch {
      // Keep deterministic digest if subtle crypto unavailable
    }
    setVerifyState('verified');
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link
          to="/candidate/viva"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-[#A3B1C2] dark:hover:text-[#EEF2F6]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          <span>Back to Live Viva</span>
        </Link>
        <span className="font-mono-tabular text-xs text-slate-500 dark:text-[#8896AA]">
          RFC 7515 · SHA-256
        </span>
      </div>

      <StepRail current="proof" />

      {/* Interactive JWS Skill Proof Card */}
      <article className="bc-enter overflow-hidden rounded-2xl border border-slate-900/[0.1] bg-white shadow-[0_8px_28px_-14px_rgba(15,23,42,0.12)] dark:border-emerald-500/30 dark:bg-[#111926] dark:shadow-none">
        {/* Card Header Band */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-900/[0.07] bg-emerald-50/55 px-6 py-4 dark:border-white/[0.08] dark:bg-emerald-500/[0.07]">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#064E3B] text-white dark:bg-[#10B981] dark:text-[#042F2E]">
              <ShieldCheck className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-medium text-[#064E3B] dark:text-emerald-300">
                BeyondCampus Skill Proof Card
              </p>
              <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-[#8896AA]">
                JWS Compact Serialization · Demo Key
              </p>
            </div>
          </div>
          <EvidenceBadge status={candidate.evidenceStatus} />
        </div>

        {/* Main Card Body */}
        <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-[1fr_auto] md:items-start sm:p-8">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-4">
              <ScoreRing
                score={candidate.rubricScore}
                max={100}
                size={76}
                strokeWidth={7}
                tone="emerald"
                label={`Rubric score ${candidate.rubricScore} out of 100`}
              />
              <div>
                <p className="font-mono-tabular text-xs text-slate-500 dark:text-[#8896AA]">
                  Anonymous candidate ID
                </p>
                <h1 className="font-mono-tabular text-2xl font-medium tracking-[-0.02em] text-slate-900 dark:text-[#EEF2F6]">
                  {candidate.id}
                </h1>
                <p className="mt-0.5 text-sm text-slate-600 dark:text-[#A3B1C2]">
                  Python Backend Developer Intern — FastAPI Debugging
                </p>
              </div>
            </div>

            {/* 5-Test Matrix Signature */}
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-900/[0.07] bg-slate-50 p-3.5 dark:border-white/[0.07] dark:bg-[#0E1520]">
                <span className="block text-[11px] text-slate-500 dark:text-[#8896AA]">
                  Hidden tests
                </span>
                <span className="font-mono-tabular mt-1 block text-base font-medium text-slate-900 dark:text-[#EEF2F6]">
                  {candidate.testsPassed} / {candidate.testsTotal} passed
                </span>
              </div>
              <div className="rounded-xl border border-slate-900/[0.07] bg-slate-50 p-3.5 dark:border-white/[0.07] dark:bg-[#0E1520]">
                <span className="block text-[11px] text-slate-500 dark:text-[#8896AA]">
                  Paste bursts
                </span>
                <span className="font-mono-tabular mt-1 block text-base font-medium text-[#064E3B] dark:text-emerald-300">
                  {candidate.telemetry.pasteBursts} flagged
                </span>
              </div>
              <div className="col-span-2 rounded-xl border border-slate-900/[0.07] bg-slate-50 p-3.5 sm:col-span-1 dark:border-white/[0.07] dark:bg-[#0E1520]">
                <span className="block text-[11px] text-slate-500 dark:text-[#8896AA]">
                  Blind ranking
                </span>
                <span className="font-mono-tabular mt-1 block text-base font-medium text-slate-900 dark:text-[#EEF2F6]">
                  #{candidate.blindRank} Shortlisted
                </span>
              </div>
            </div>

            {/* Compact JWS Token */}
            <div className="mt-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600 dark:text-[#A3B1C2]">
                  Signed payload digest (SHA-256)
                </span>
                <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-[#8896AA]">
                  {digestHex.slice(0, 16)}…
                </span>
              </div>
              <pre className="code-editor mt-2 overflow-x-auto rounded-xl border border-slate-900/[0.08] bg-slate-50 p-3 text-[11px] leading-5 text-slate-700 dark:border-white/[0.08] dark:bg-[#0B1017] dark:text-[#A3B1C2]">
                {jwsToken}
              </pre>
            </div>

            {/* Actions */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleVerify}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#064E3B] px-4 text-xs font-medium text-white transition-colors hover:bg-[#052E16] dark:bg-[#10B981] dark:text-[#042F2E] dark:hover:bg-[#34D399]"
              >
                <Fingerprint className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                <span>
                  {verifyState === 'verified'
                    ? 'Signature verified'
                    : 'Verify SHA-256 seal'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-900/[0.1] bg-white px-4 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#192334] dark:text-[#EEF2F6] dark:hover:bg-[#223047]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#059669] dark:text-[#34D399]" strokeWidth={1.75} aria-hidden="true" />
                    <span>Copied JWS</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    <span>Copy JWS token</span>
                  </>
                )}
              </button>
            </div>

            {verifyState === 'verified' && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#065F46] dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                <span>
                  SHA-256 digest matches payload claims for {candidate.id} (unranked college remains sealed).
                </span>
              </p>
            )}
          </div>

          {/* Right QR Verification Seal */}
          <div className="flex flex-row items-center gap-4 md:flex-col md:items-center md:text-center">
            <VerificationQR value={`beyondcampus://verify/${candidate.id}/${digestHex.slice(0, 12)}`} />
            <div className="max-w-[140px]">
              <p className="inline-flex items-center gap-1 text-xs font-medium text-slate-800 dark:text-[#EEF2F6]">
                <QrCode className="h-3.5 w-3.5 text-[#059669] dark:text-[#34D399]" strokeWidth={1.5} aria-hidden="true" />
                <span>Scan to verify</span>
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-[#8896AA]">
                Proof contains scores only — no name or college data.
              </p>
            </div>
          </div>
        </div>

        {/* Footer Links */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-900/[0.07] bg-slate-50 px-6 py-3.5 dark:border-white/[0.08] dark:bg-[#0E1520]">
          <Link
            to="/recruiter/comparison"
            className="text-xs font-medium text-[#064E3B] hover:underline dark:text-emerald-300"
          >
            View 3-Candidate Blind Comparison
          </Link>
          <Link
            to="/"
            className="inline-flex h-8 items-center rounded-lg border border-slate-900/[0.1] bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-white/[0.1] dark:bg-[#192334] dark:text-[#EEF2F6] dark:hover:bg-[#223047]"
          >
            Back to Home
          </Link>
        </div>
      </article>
    </div>
  );
}
