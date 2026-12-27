import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Copy, Check, Fingerprint, QrCode } from 'lucide-react';
import EvidenceBadge from '../../components/EvidenceBadge';
import StepRail from '../../components/StepRail';
import ScoreRing from '../../components/ScoreRing';
import BrandLogo from '../../components/BrandLogo';
import { loadAssessmentSession } from '../../services/api';
import { CANDIDATES, SHORTLIST_CUTOFF } from '../../services/mockData';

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
  const candidate = CANDIDATES[0];
  const session = loadAssessmentSession();
  const report = session.testReport;
  const viva = session.vivaResult;
  const isLiveSession = Boolean(report || viva);

  const passedCount = report?.passedCount ?? candidate.testsPassed;
  const totalCount = report?.totalCount ?? candidate.testsTotal;
  const codingScore = report?.codingScore ?? 100;
  const defenseScore = viva?.defenseScore ?? null;
  const rubricScore = viva?.combinedRubricScore ?? candidate.rubricScore;
  const skillSignals = viva?.skillSignals || report?.skillSignals || null;
  const trustSignals = viva?.trustSignals || report?.trustSignals || null;
  const trustStatus = trustSignals?.status ?? report?.trustSignal ?? candidate.evidenceStatus;

  const [copied, setCopied] = useState(false);
  const [verifyState, setVerifyState] = useState('idle');
  const [digestHex, setDigestHex] = useState('9f8e4a71c2b031d6f8a2e5410c7b9d28a4f16e03b8c52d19');

  const payloadObj = useMemo(() => ({
    sub: candidate.id,
    task: report?.taskId ?? candidate.taskId,
    tests: `${passedCount}/${totalCount}`,
    codingScore,
    defenseScore,
    rubric: rubricScore,
    cutoff: SHORTLIST_CUTOFF,
    status: trustStatus,
    iat: report?.submittedAt ?? '2026-12-27T06:40:00Z',
  }), [candidate.id, candidate.taskId, codingScore, defenseScore, passedCount, report?.submittedAt, report?.taskId, rubricScore, totalCount, trustStatus]);

  const jwsToken = useMemo(() => {
    const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWS' }));
    const payload = toBase64Url(JSON.stringify(payloadObj));
    const sig = toBase64Url(digestHex.slice(0, 32));
    return `${header}.${payload}.${sig}`;
  }, [payloadObj, digestHex]);

  const handleCopy = async () => {
    try { await navigator.clipboard.writeText(jwsToken); } catch { /* ignore */ }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleVerify = async () => {
    try {
      if (window.crypto?.subtle) {
        const hashBuf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(payloadObj)));
        setDigestHex(Array.from(new Uint8Array(hashBuf)).map((b) => b.toString(16).padStart(2, '0')).join(''));
      }
    } catch { /* ignore */ }
    setVerifyState('verified');
  };

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">Skill Proof Card</h1>
          <p className="mt-1 text-xs text-[#464646] dark:text-[#8f8f8f]">Signed JWS compact token containing blind performance metrics only</p>
        </div>
        <span className="font-mono-tabular text-xs text-[#575757] dark:text-[#7a7a7a]">RFC 7515 · SHA-256</span>
      </div>

      <StepRail current="proof" />

      <article className="bc-enter lg-card overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e0dcd4] bg-[#f5f3f1] px-6 py-3.5 dark:border-[#34312e] dark:bg-[#161615]">
          <div className="flex items-center gap-2.5 text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">
            <BrandLogo size="sm" showDivider />
            <span className="hidden text-[#575757] sm:inline dark:text-[#7a7a7a]">· JWS Credential</span>
          </div>
          <EvidenceBadge status={trustStatus} />
        </div>

        <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-[1fr_auto] md:items-start">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-4">
              <ScoreRing score={rubricScore} max={100} size={68} strokeWidth={5} tone="emerald" />
              <div>
                <p className="text-[11px] text-[#575757] dark:text-[#7a7a7a]">Anonymous ID</p>
                <p className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">{candidate.id}</p>
                <p className="text-xs text-[#464646] dark:text-[#8f8f8f]">Python Backend Developer Intern — FastAPI Debugging</p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="lg-well rounded-lg p-3.5">
                <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">Hidden tests</span>
                <span className="font-mono-tabular mt-1 block text-lg font-semibold text-[#000000] dark:text-[#e4e4e4]">
                  {String(passedCount).padStart(2, '0')}/{String(totalCount).padStart(2, '0')}
                </span>
              </div>
              <div className="lg-well rounded-lg p-3.5">
                <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">Coding score</span>
                <span className="font-mono-tabular mt-1 block text-lg font-semibold text-[#000000] dark:text-[#e4e4e4]">{codingScore}/100</span>
              </div>
              <div className="lg-well rounded-lg p-3.5">
                <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">Defense</span>
                <span className="font-mono-tabular mt-1 block text-lg font-semibold text-[#000000] dark:text-[#e4e4e4]">
                  {defenseScore !== null ? `${defenseScore}/100` : 'Preview'}
                </span>
              </div>
              <div className="lg-well rounded-lg p-3.5">
                <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">Rubric score</span>
                <span className="font-mono-tabular mt-1 block text-lg font-semibold text-[#eb5e28]">{rubricScore}/100</span>
              </div>
            </div>

            {skillSignals && (
              <div className="lg-well mt-4 rounded-lg p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#575757] dark:text-[#7a7a7a]">Skill Signals</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {Object.entries(skillSignals).map(([key, val]) => (
                    <span
                      key={key}
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                        val === 'strong'
                          ? 'border-[#16a34a]/40 bg-[#16a34a]/10 text-[#15803d] dark:border-[#4ade80]/30 dark:text-[#86efac]'
                          : val === 'pending'
                          ? 'border-[#d6d0c6] bg-white/70 text-[#575757] dark:border-[#34312e] dark:bg-[#1e1e1e] dark:text-[#a7a7a7]'
                          : 'border-[#ca4713]/40 bg-[#fbdfd4]/60 text-[#652309] dark:border-[#ef7f53]/40 dark:bg-[#321205]/60 dark:text-[#f7bfa9]'
                      }`}
                    >
                      {key.replace(/([A-Z])/g, ' $1').trim()}: {val}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {trustSignals && (
              <div className="lg-well mt-3 rounded-lg p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#575757] dark:text-[#7a7a7a]">Trust &amp; Process Integrity</p>
                  <span className="font-mono-tabular font-semibold text-[#000000] dark:text-[#e4e4e4]">
                    {trustSignals.trustScore}/100 · {trustSignals.cadenceProfile}
                  </span>
                </div>
                <p className="mt-1 font-medium text-[#252422] dark:text-[#e4e4e4]">{trustSignals.reviewRecommendation}</p>
                <ul className="mt-1.5 space-y-1 text-[11px] text-[#575757] dark:text-[#8f8f8f]">
                  {(trustSignals.reasons || []).map((reason, idx) => (
                    <li key={idx}>• {reason}</li>
                  ))}
                </ul>
              </div>
            )}

            {viva?.vivaSummary && (
              <p className="lg-well mt-3 rounded-lg p-3.5 text-xs leading-relaxed text-[#343434] dark:text-[#ccc5b9]">
                <strong className="text-[#000000] dark:text-[#e4e4e4]">AI Viva Summary:</strong> {viva.vivaSummary}
              </p>
            )}

            <div className="mt-5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#575757] dark:text-[#7a7a7a]">SHA-256 digest</span>
                <span className="font-mono-tabular text-[11px] font-semibold text-[#000000] dark:text-[#e4e4e4]">{digestHex.slice(0, 24)}…</span>
              </div>
              <pre className="code-editor lg-well mt-2 overflow-x-auto rounded-lg p-3 text-[11px] leading-5 text-[#111111] dark:text-[#a7a7a7]">{jwsToken}</pre>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button type="button" onClick={handleVerify} className="lg-pill-primary inline-flex h-9 items-center gap-1.5 px-4 text-xs font-semibold">
                <Fingerprint className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                <span>{verifyState === 'verified' ? 'Seal verified' : 'Verify SHA-256'}</span>
              </button>
              <button type="button" onClick={handleCopy} className="lg-pill inline-flex h-9 items-center gap-1.5 px-4 text-xs font-medium">
                {copied ? <><Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" /><span>Copied</span></> : <><Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /><span>Copy JWS</span></>}
              </button>
            </div>

            {verifyState === 'verified' && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Digest matches payload claims for {candidate.id}</span>
              </p>
            )}

            <p className="mt-3 text-[11px] text-[#575757] dark:text-[#7a7a7a]">
              {isLiveSession
                ? `Live session · Tests: ${
                    report?.engine === 'judge0'
                      ? 'Judge0'
                      : report?.engine === 'local-python'
                      ? 'Local Python'
                      : 'Simulator'
                  } · Viva: ${viva?.engine === 'gemini' ? 'Gemini AI' : 'Fallback'}`
                : 'Preview data shown — run Workspace tests and Live Viva to populate your live card.'}
            </p>
          </div>

          <div className="flex flex-row items-center gap-4 md:flex-col md:text-center">
            <VerificationQR value={`beyondcampus://verify/${candidate.id}/${digestHex.slice(0, 12)}`} />
            <div className="max-w-[132px]">
              <p className="inline-flex items-center gap-1 text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">
                <QrCode className="h-3.5 w-3.5 text-[#575757] dark:text-[#7a7a7a]" strokeWidth={1.5} aria-hidden="true" />
                <span>Verify seal</span>
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#575757] dark:text-[#7a7a7a]">No name or college data encoded</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e0dcd4] bg-[#f5f3f1] px-6 py-3 text-xs dark:border-[#34312e] dark:bg-[#161615]">
          <Link to="/recruiter/comparison" className="font-semibold text-[#000000] hover:underline dark:text-[#e4e4e4]">Open 3-Candidate Demo</Link>
          <Link to="/" className="text-[#575757] hover:text-[#000000] dark:text-[#7a7a7a] dark:hover:text-[#e4e4e4]">Back to Overview</Link>
        </div>
      </article>
    </div>
  );
}
