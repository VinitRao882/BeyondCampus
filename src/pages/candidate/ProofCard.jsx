import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Copy, Check, Fingerprint, QrCode, Send } from 'lucide-react';
import EvidenceBadge from '../../components/EvidenceBadge';
import StepRail from '../../components/StepRail';
import ScoreRing from '../../components/ScoreRing';
import BrandLogo from '../../components/BrandLogo';
import { useI18n } from '../../hooks/useI18n';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import { verifySkillProofToken } from '../../services/proof';
import { USE_MOCK_API, TEACHBACK_ENABLED, getTeachback, verifyProofApi } from '../../services/api';

export default function ProofCard() {
  const { lang, t } = useI18n();
  const { liveSession, publishLiveCandidate, scoresLocked, candidates } = useBeyondCampus();
  const [copied, setCopied] = useState(false);
  const [verifyState, setVerifyState] = useState('idle');
  const [publishError, setPublishError] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [teachback, setTeachback] = useState(null);
  const claims = liveSession.proofClaims;
  const jwsToken = liveSession.proofToken || '';
  const hasProof = Boolean(jwsToken && claims?.submissionId && claims.submissionId === liveSession.testReport?.submissionId && (USE_MOCK_API ? claims.simulated === true : !claims.simulated));
  const digestHex = jwsToken.split('.')[2] || '';
  useEffect(() => { setVerifyState('idle'); }, [jwsToken]);
  useEffect(() => {
    setTeachback(null);
    if (!hasProof || !TEACHBACK_ENABLED) return;
    const ctl = new AbortController();
    getTeachback(claims.submissionId, ctl.signal).then(r => { if (!ctl.signal.aborted) setTeachback(r.session); }).catch(() => {});
    return () => ctl.abort();
  }, [hasProof, jwsToken]);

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
  const passedCount = claims.testsPassed;
  const totalCount = claims.testsTotal;
  const reviewed = candidates.find(c => c.id === claims.sub);
  const attachable = TEACHBACK_ENABLED && teachback?.complete && reviewed?.reviewerDecision?.teachbackSubmissionId !== claims.submissionId && !reviewed?.reviewerDecision?.humanReviewed;
  const attached = reviewed?.reviewerDecision?.teachbackSubmissionId === claims.submissionId;
  const evidenceStatus = reviewed?.evidenceStatus ?? claims.evidenceStatus;
  const report = liveSession.testReport;
  const viva = liveSession.vivaResult;
  const codingScore = claims.codingScore ?? null;
  const defenseScore = claims.defenseScore ?? null;
  const skillSignals = viva?.skillSignals || report?.skillSignals;
  const trustSignals = viva?.trustSignals ? { ...viva.trustSignals, reviewRecommendation: 'Evidence at assessment time' } : null;
  const isLiveSession = !USE_MOCK_API;

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">{t.proof.pageTitle}</h1>
          <p className="mt-1 text-xs text-[#464646] dark:text-[#8f8f8f]">{USE_MOCK_API ? (lang === 'hi' ? 'सिम्युलेटेड पूर्वावलोकन — सर्वर सत्यापित नहीं' : 'Simulated preview credential — not server verified') : ['judge0','vercel-sandbox'].includes(claims.codingEngine) && claims.vivaEngine === 'gemini' && ['production','prod'].includes(claims.environment) ? 'Server-issued assessment credential' : 'Development credential — not a full live assessment'}</p>
        </div>
        <span className="font-mono-tabular text-xs text-[#575757] dark:text-[#7a7a7a]">{USE_MOCK_API ? 'Preview' : 'HS256 · JWS'}</span>
      </div>

      <StepRail current="proof" />
      {TEACHBACK_ENABLED && <div className="lg-card my-4 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div><strong>TeachBack AI {attached ? (lang === 'hi' ? '· संलग्न' : '· Attached') : teachback?.complete ? (lang === 'hi' ? '· पूरा' : '· Complete') : ''}</strong><p className="text-xs mt-1">{lang === 'hi' ? 'वैकल्पिक पूरक साक्ष्य: सिखाएँ, सुधारें, लागू करें। प्रकाशित करने से पहले पूरा करें।' : 'Optional additional evidence: Teach, Correct, Apply. Complete before publishing to blind review.'}</p></div>
        <Link to="/candidate/teachback" className="lg-pill-primary px-4 py-2 text-xs">{lang === 'hi' ? 'TeachBack खोलें' : 'Open TeachBack'}</Link>
      </div>}

      <article className="bc-enter lg-card overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e0dcd4] bg-[#f5f3f1] px-6 py-3.5 dark:border-[#34312e] dark:bg-[#161615]">
          <div className="flex items-center gap-2.5 text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">
            <BrandLogo size="sm" showDivider />
            <span className="hidden text-[#575757] sm:inline dark:text-[#7a7a7a]">{t.proof.credentialSuffix}</span>
          </div>
          <EvidenceBadge status={evidenceStatus} />
          {reviewed && reviewed.evidenceStatus !== claims.evidenceStatus && <span className="text-xs">Issued as {claims.evidenceStatus}; current reviewer decision: {reviewed.evidenceStatus}</span>}
        </div>

        <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-[1fr_auto] md:items-start">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-4">
              <ScoreRing score={rubricScore} max={100} size={68} strokeWidth={5} tone="emerald" />
              <div>
                <p className="text-[11px] text-[#575757] dark:text-[#7a7a7a]">{t.proof.anonymousId}</p>
                <p className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">{candidateId}</p>
                <p className="text-xs text-[#464646] dark:text-[#8f8f8f]">{claims.taskId === 'task-fastapi-001' ? t.proof.roleSubtitle : claims.taskId}</p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="lg-well rounded-lg p-3.5">
                <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">{t.proof.hiddenTests}</span>
                <span className="font-mono-tabular mt-1 block text-lg font-semibold text-[#000000] dark:text-[#e4e4e4]">
                  {String(passedCount).padStart(2, '0')}/{String(totalCount).padStart(2, '0')}
                </span>
              </div>
              <div className="lg-well rounded-lg p-3.5">
                <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">{lang === 'hi' ? 'कोडिंग स्कोर' : 'Coding score'}</span>
                <span className="font-mono-tabular mt-1 block text-lg font-semibold text-[#000000] dark:text-[#e4e4e4]">{codingScore === null ? "—" : `${codingScore}/100`}</span>
              </div>
              <div className="lg-well rounded-lg p-3.5">
                <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">{lang === 'hi' ? 'डिफ़ेंस' : 'Defense'}</span>
                <span className="font-mono-tabular mt-1 block text-lg font-semibold text-[#000000] dark:text-[#e4e4e4]">
                  {defenseScore !== null ? `${defenseScore}/100` : '—'}
                </span>
              </div>
              <div className="lg-well rounded-lg p-3.5">
                <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">{t.proof.rubricScore}</span>
                <span className="font-mono-tabular mt-1 block text-lg font-semibold text-[#eb5e28]">{rubricScore}/100</span>
              </div>
            </div>

            {skillSignals && (
              <div className="lg-well mt-4 rounded-lg p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#575757] dark:text-[#7a7a7a]">
                  {lang === 'hi' ? 'कौशल संकेत' : 'Skill Signals'}
                </p>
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
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#575757] dark:text-[#7a7a7a]">
                    {lang === 'hi' ? 'ट्रस्ट और प्रक्रिया अखंडता' : 'Trust & Process Integrity'}
                  </p>
                  <span className="font-mono-tabular font-semibold text-[#000000] dark:text-[#e4e4e4]">
                    {typeof trustSignals.trustScore === "number" ? trustSignals.trustScore + "/100 · " : ""}{trustSignals.cadenceProfile || trustSignals.status}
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
                <strong className="text-[#000000] dark:text-[#e4e4e4]">{lang === 'hi' ? 'AI वाइवा सारांश:' : 'AI Viva Summary:'}</strong> {viva.vivaSummary}
              </p>
            )}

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
                <span>{verifyState === 'verified' ? (USE_MOCK_API ? 'Integrity checked' : 'Seal verified') : verifyState === 'checking' ? 'Checking…' : 'Verify proof'}</span>
              </button>
              <button type="button" onClick={handleCopy} className="lg-pill inline-flex h-9 items-center gap-1.5 px-4 text-xs font-medium">
                {copied ? <><Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" /><span>{t.proof.copied}</span></> : <><Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /><span>{t.proof.copyToken}</span></>}
              </button>
              <button
                type="button"
                disabled={scoresLocked || reviewed?.reviewerDecision?.humanReviewed || (liveSession.publishedToReview && !attachable) || publishing}
                onClick={handlePublish}
                className="lg-pill-dark inline-flex h-9 items-center gap-1.5 px-4 text-xs font-semibold disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>{attachable && liveSession.publishedToReview ? (lang === 'hi' ? 'TeachBack संलग्न करें' : 'Attach TeachBack evidence') : liveSession.publishedToReview ? t.proof.publishedQueue : TEACHBACK_ENABLED && !teachback?.complete ? (lang === 'hi' ? 'TeachBack के बिना प्रकाशित करें' : 'Publish without TeachBack') : t.proof.publishReview}</span>
              </button>
            </div>

            {publishError && <p role="alert" className="mt-3 text-sm text-red-600">{publishError}</p>}
            {verifyState === 'invalid' && <p role="alert" className="mt-3 text-sm text-red-600">This proof is invalid or no longer current.</p>}
            {verifyState === 'unavailable' && <p role="alert" className="mt-3 text-sm text-red-600">Cannot reach the verification server. Try again.</p>}
            {verifyState === 'verified' && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#000000] dark:text-[#e4e4e4]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{USE_MOCK_API ? 'Preview integrity only — not issuer verified' : 'Verified stored assessment credential'} for {candidateId}</span>
              </p>
            )}

            <p className="mt-3 text-[11px] text-[#575757] dark:text-[#7a7a7a]">
              {isLiveSession
                ? `Issued Assessment · Coding: ${
                    report?.engine === 'judge0' || report?.engine === 'vercel-sandbox'
                      ? 'Isolated Sandbox'
                      : report?.engine === 'local-python' ? 'Local development tests' : 'Simulated or unknown runner'
                  } · Defense: ${viva?.engine === 'gemini' ? 'AI Rubric' : 'Structured rubric (not AI)'}`
                : lang === 'hi'
                ? 'पूर्वावलोकन डेटा दिख रहा है — अपना लाइव कार्ड बनाने के लिए वर्कस्पेस टेस्ट और लाइव वाइवा चलाएँ।'
                : 'Simulated preview — not issuer verified.'}
            </p>
          </div>

          <div className="flex flex-row items-center gap-4 md:flex-col md:text-center">
            <div className="max-w-[132px] text-xs">{USE_MOCK_API ? 'Local integrity check only.' : 'Copy the token to verify it independently.'}</div>
            <div className="max-w-[132px]">
              <p className="inline-flex items-center gap-1 text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">
                <QrCode className="h-3.5 w-3.5 text-[#575757] dark:text-[#7a7a7a]" strokeWidth={1.5} aria-hidden="true" />
                <Link to="/verify" className="hover:underline">{t.shell.navItems.verify}</Link>
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#575757] dark:text-[#7a7a7a]">{t.proof.noPiiEncoded}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e0dcd4] bg-[#f5f3f1] px-6 py-3 text-xs dark:border-[#34312e] dark:bg-[#161615]">
          <Link to="/candidate/task" className="font-semibold text-[#000000] hover:underline dark:text-[#e4e4e4]">{t.shell.navItems.task}</Link>
          <Link to="/" className="text-[#575757] hover:text-[#000000] dark:text-[#7a7a7a] dark:hover:text-[#e4e4e4]">{t.proof.backHome}</Link>
        </div>
      </article>
    </div>
  );
}
