import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Copy, Check, Fingerprint, QrCode, Send } from 'lucide-react';
import EvidenceBadge from '../../components/EvidenceBadge';
import StepRail from '../../components/StepRail';
import ScoreRing from '../../components/ScoreRing';
import BrandLogo from '../../components/BrandLogo';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import { verifySkillProofToken } from '../../services/proof';
import { USE_MOCK_API, fetchTaskBrief, verifyProofApi } from '../../services/api';

export default function ProofCard() {
  const { shortlistCutoff, liveSession, publishLiveCandidate, scoresLocked } = useBeyondCampus();
  const [copied, setCopied] = useState(false);
  const [verifyState, setVerifyState] = useState('idle');
  const [publishError, setPublishError] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [taskMeta, setTaskMeta] = useState(null);
  const claims = liveSession.proofClaims;
  const jwsToken = liveSession.proofToken || '';
  const hasProof = Boolean(jwsToken && claims?.submissionId && claims.submissionId === liveSession.testReport?.submissionId && (USE_MOCK_API ? claims.simulated === true : !claims.simulated));
  const digestHex = jwsToken.split('.')[2] || '';
  useEffect(() => { setVerifyState('idle'); }, [jwsToken]);
  useEffect(() => {
    if (!claims?.taskId) return;
    fetchTaskBrief(claims.taskId).then(setTaskMeta).catch(() => {});
  }, [claims?.taskId]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jwsToken);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch { setPublishError('Could not copy the token.'); }
  };

  const handleVerify = async () => {
    if (!hasProof) return;
    setVerifyState('checking');
    try {
      const res = USE_MOCK_API ? await verifySkillProofToken(jwsToken) : await verifyProofApi(jwsToken);
      setVerifyState(res.valid ? 'verified' : 'invalid');
    } catch { setVerifyState('unavailable'); }
  };

  const handlePublish = async () => {
    setPublishing(true);
    setPublishError('');
    try { await publishLiveCandidate(); }
    catch (error) { setPublishError(error.message || 'Publishing failed. Please retry.'); }
    finally { setPublishing(false); }
  };

  if (!hasProof) return (
    <div className="mx-auto max-w-[1040px] px-4 py-6">
      <h1 className="text-2xl font-semibold">Skill Proof Card</h1>
      <p className="mt-3 text-sm">Complete the coding assessment and submit your viva to receive a proof card.</p>
      <Link to="/candidate/workspace" className="lg-pill-primary mt-4 inline-flex px-4 py-2 text-sm">Go to workspace</Link>
    </div>
  );

  const candidateId = claims.sub;
  const rubricScore = claims.rubricScore;
  const testsPassed = claims.testsPassed;
  const testsTotal = claims.testsTotal;
  const evidenceStatus = claims.evidenceStatus;
  const pasteCount = liveSession.telemetryLogs?.pasteEvents?.length ?? 0;
  const taskTitle = typeof taskMeta?.title === 'string' ? taskMeta.title : taskMeta?.title?.en || claims.taskId;
  const skills = taskMeta?.stack || ['Python 3.11', 'FastAPI'];
  const issuedDate = claims.issuedAt ? new Date(claims.issuedAt).toLocaleDateString() : new Date().toLocaleDateString();

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">Skill Proof Card</h1>
          <p className="mt-1 text-xs text-[#464646] dark:text-[#8f8f8f]">{USE_MOCK_API ? 'Simulated demo credential — not a server-verified skill proof' : 'Server-issued JWS containing blind assessment results'}</p>
        </div>
        <span className="font-mono-tabular text-xs text-[#575757] dark:text-[#7a7a7a]">{USE_MOCK_API ? 'Demo only' : 'HS256 · JWS'}</span>
      </div>

      <StepRail current="proof" />

      <article className="bc-enter lg-card overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e0dcd4] bg-[#f5f3f1] px-6 py-3.5 dark:border-[#34312e] dark:bg-[#161615]">
          <div className="flex items-center gap-2.5 text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">
            <BrandLogo size="sm" showDivider />
            <span className="hidden text-[#575757] sm:inline dark:text-[#7a7a7a]">· JWS Credential</span>
          </div>
          <EvidenceBadge status={evidenceStatus} />
        </div>

        <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-[1fr_auto] md:items-start">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-4">
              <ScoreRing score={rubricScore} max={100} size={68} strokeWidth={5} tone="emerald" />
              <div>
                <p className="text-[11px] text-[#575757] dark:text-[#7a7a7a]">Anonymous ID</p>
                <p className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">{candidateId}</p>
                <p className="text-xs text-[#464646] dark:text-[#8f8f8f]">{taskTitle} · Issued {issuedDate}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {skills.map((sk) => (
                    <span key={sk} className="lg-well rounded-full px-2.5 py-0.5 text-[11px] font-medium text-[#403d39] dark:text-[#ccc5b9]">{sk}</span>
                  ))}
                  <span className="lg-well font-mono-tabular rounded-full px-2.5 py-0.5 text-[11px] text-[#575757] dark:text-[#928c84]">
                    ID: {claims.submissionId}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="lg-well rounded-lg p-3.5">
                <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">Hidden tests</span>
                <span className="font-mono-tabular mt-1 block text-lg font-semibold text-[#000000] dark:text-[#e4e4e4]">{String(testsPassed).padStart(2, '0')}/{String(testsTotal).padStart(2, '0')}</span>
              </div>
              <div className="lg-well rounded-lg p-3.5">
                <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">Paste bursts</span>
                <span className="font-mono-tabular mt-1 block text-lg font-semibold text-[#000000] dark:text-[#e4e4e4]">{String(pasteCount).padStart(2, '0')}</span>
              </div>
              <div className="lg-well col-span-2 rounded-lg p-3.5 sm:col-span-1">
                <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">Cutoff</span>
                <span className="font-mono-tabular mt-1 block text-lg font-semibold text-[#000000] dark:text-[#e4e4e4]">{shortlistCutoff}/100</span>
              </div>
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#575757] dark:text-[#7a7a7a]">Signature</span>
                <span className="font-mono-tabular text-[11px] font-semibold text-[#000000] dark:text-[#e4e4e4]">{digestHex.slice(0, 24)}…</span>
              </div>
              <pre className="code-editor lg-well mt-2 overflow-x-auto rounded-lg p-3 text-[11px] leading-5 text-[#111111] dark:text-[#a7a7a7]">{jwsToken}</pre>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button type="button" onClick={handleVerify} className="lg-pill-primary inline-flex h-9 items-center gap-1.5 px-4 text-xs font-semibold">
                <Fingerprint className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                <span>{verifyState === 'verified' ? (USE_MOCK_API ? 'Demo integrity checked' : 'Seal verified') : verifyState === 'checking' ? 'Checking…' : 'Verify proof'}</span>
              </button>
              <button type="button" onClick={handleCopy} className="lg-pill inline-flex h-9 items-center gap-1.5 px-4 text-xs font-medium">
                {copied ? <><Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" /><span>Copied</span></> : <><Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /><span>Copy JWS</span></>}
              </button>
              <button
                type="button"
                disabled={scoresLocked || liveSession.publishedToReview || publishing}
                onClick={handlePublish}
                className="lg-pill-dark inline-flex h-9 items-center gap-1.5 px-4 text-xs font-semibold disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>{liveSession.publishedToReview ? 'Published to Queue' : 'Publish to Blind Review'}</span>
              </button>
            </div>

            {publishError && <p role="alert" className="mt-3 text-sm text-red-600">{publishError}</p>}
            {verifyState === 'invalid' && <p role="alert" className="mt-3 text-sm text-red-600">This proof is invalid or no longer current.</p>}
            {verifyState === 'unavailable' && <p role="alert" className="mt-3 text-sm text-red-600">Cannot reach the verification server. Try again.</p>}
            {verifyState === 'verified' && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{USE_MOCK_API ? 'Demo integrity only — not issuer verification' : 'Server verified the stored assessment credential'} for {candidateId}</span>
              </p>
            )}
          </div>

          <div className="flex flex-row items-center gap-4 md:flex-col md:text-center">
            <div className="max-w-[132px] text-xs">Copy the token to verify it with the server.</div>
            <div className="max-w-[132px]">
              <p className="inline-flex items-center gap-1 text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">
                <QrCode className="h-3.5 w-3.5 text-[#575757] dark:text-[#7a7a7a]" strokeWidth={1.5} aria-hidden="true" />
                <span>Proof verification</span>
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#575757] dark:text-[#7a7a7a]">No name or college data encoded</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e0dcd4] bg-[#f5f3f1] px-6 py-3 text-xs dark:border-[#34312e] dark:bg-[#161615]">
          <Link to={`/verify?token=${encodeURIComponent(jwsToken)}`} className="font-semibold text-[#eb5e28] hover:underline dark:text-[#ef7f53]">Open Public Verifier</Link>
          <div className="flex items-center gap-4">
            <Link to="/candidate/task" className="font-medium text-[#403d39] hover:text-[#000000] dark:text-[#ccc5b9] dark:hover:text-[#e4e4e4]">Task Brief</Link>
            <Link to="/" className="text-[#575757] hover:text-[#000000] dark:text-[#7a7a7a] dark:hover:text-[#e4e4e4]">Back to Overview</Link>
          </div>
        </div>
      </article>
    </div>
  );
}
