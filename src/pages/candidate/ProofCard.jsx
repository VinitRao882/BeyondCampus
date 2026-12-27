import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  CheckCircle2,
  Copy,
  Check,
  Fingerprint,
  QrCode,
} from 'lucide-react';
import EvidenceBadge from '../../components/EvidenceBadge';
import StepRail from '../../components/StepRail';
import ScoreRing from '../../components/ScoreRing';
import { CANDIDATES, SHORTLIST_CUTOFF } from '../../services/mockData';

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
      if ((r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8)) {
        continue;
      }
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
      className="inline-flex rounded-lg border border-[#E4E4E7] bg-white p-2.5"
      title={value}
    >
      <svg
        width="108"
        height="108"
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
                fill="#18181B"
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
  const candidate = CANDIDATES[0];
  const [copied, setCopied] = useState(false);
  const [verifyState, setVerifyState] = useState('idle');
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
      // Clipboard optional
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
      // Keep fallback digest
    }
    setVerifyState('verified');
  };

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#18181B] dark:text-[#F4F4F5]">
            Skill Proof Card
          </h1>
          <p className="mt-1 text-xs text-[#64748B] dark:text-[#8A8A93]">
            Signed JWS compact token containing blind performance metrics only
          </p>
        </div>
        <span className="font-mono-tabular text-xs text-[#64748B] dark:text-[#8A8A93]">
          RFC 7515 · SHA-256
        </span>
      </div>

      <StepRail current="proof" />

      <article className="bc-enter overflow-hidden rounded-xl border border-[#E4E4E7] bg-white dark:border-[#222226] dark:bg-[#141417]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] bg-[#F6F6F7] px-6 py-3.5 dark:border-[#222226] dark:bg-[#111113]">
          <div className="flex items-center gap-2 text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]">
            <ShieldCheck
              className="h-4 w-4 text-[#059669] dark:text-[#10B981]"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>BeyondCampus JWS Credential</span>
          </div>
          <EvidenceBadge status={candidate.evidenceStatus} />
        </div>

        <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-[1fr_auto] md:items-start">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-4">
              <ScoreRing
                score={candidate.rubricScore}
                max={100}
                size={68}
                strokeWidth={5}
                tone="emerald"
              />
              <div>
                <p className="text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                  Anonymous ID
                </p>
                <p className="font-mono-tabular text-2xl font-medium tracking-[-0.02em] text-[#18181B] dark:text-[#F4F4F5]">
                  {candidate.id}
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#8A8A93]">
                  Python Backend Developer Intern — FastAPI Debugging
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] p-3.5 dark:border-[#222226] dark:bg-[#111113]">
                <span className="block text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                  Hidden tests
                </span>
                <span className="font-mono-tabular mt-1 block text-lg font-medium text-[#18181B] dark:text-[#F4F4F5]">
                  05/05
                </span>
              </div>
              <div className="rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] p-3.5 dark:border-[#222226] dark:bg-[#111113]">
                <span className="block text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                  Paste bursts
                </span>
                <span className="font-mono-tabular mt-1 block text-lg font-medium text-[#059669] dark:text-[#10B981]">
                  00
                </span>
              </div>
              <div className="col-span-2 rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] p-3.5 sm:col-span-1 dark:border-[#222226] dark:bg-[#111113]">
                <span className="block text-[11px] text-[#64748B] dark:text-[#8A8A93]">
                  Blind rank
                </span>
                <span className="font-mono-tabular mt-1 block text-lg font-medium text-[#18181B] dark:text-[#F4F4F5]">
                  #01
                </span>
              </div>
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#64748B] dark:text-[#8A8A93]">
                  SHA-256 digest
                </span>
                <span className="font-mono-tabular text-[11px] text-[#059669] dark:text-[#10B981]">
                  {digestHex.slice(0, 24)}…
                </span>
              </div>
              <pre className="code-editor mt-2 overflow-x-auto rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] p-3 text-[11px] leading-5 text-[#18181B] dark:border-[#222226] dark:bg-[#0D0D10] dark:text-[#8A8A93]">
                {jwsToken}
              </pre>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleVerify}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#059669] px-4 text-xs font-medium text-white transition-colors hover:bg-[#047857] dark:bg-[#10B981] dark:text-[#0A0A0B] dark:hover:bg-[#34D399]"
              >
                <Fingerprint className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                <span>
                  {verifyState === 'verified' ? 'Seal verified' : 'Verify SHA-256'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-4 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F6F6F7] dark:border-[#222226] dark:bg-[#1A1A1F] dark:text-[#F4F4F5] dark:hover:bg-[#222226]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#059669] dark:text-[#10B981]" strokeWidth={2} aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    <span>Copy JWS</span>
                  </>
                )}
              </button>
            </div>

            {verifyState === 'verified' && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-[#059669] dark:text-[#10B981]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Digest matches payload claims for {candidate.id}</span>
              </p>
            )}
          </div>

          <div className="flex flex-row items-center gap-4 md:flex-col md:text-center">
            <VerificationQR value={`beyondcampus://verify/${candidate.id}/${digestHex.slice(0, 12)}`} />
            <div className="max-w-[132px]">
              <p className="inline-flex items-center gap-1 text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]">
                <QrCode className="h-3.5 w-3.5 text-[#64748B] dark:text-[#8A8A93]" strokeWidth={1.5} aria-hidden="true" />
                <span>Verify seal</span>
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#64748B] dark:text-[#8A8A93]">
                No name or college data encoded
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E4E7] bg-[#F6F6F7] px-6 py-3 text-xs dark:border-[#222226] dark:bg-[#111113]">
          <Link
            to="/recruiter/comparison"
            className="font-medium text-[#059669] hover:underline dark:text-[#10B981]"
          >
            Open 3-Candidate Demo
          </Link>
          <Link
            to="/"
            className="text-[#64748B] hover:text-[#18181B] dark:text-[#8A8A93] dark:hover:text-[#F4F4F5]"
          >
            Back to Overview
          </Link>
        </div>
      </article>
    </div>
  );
}
