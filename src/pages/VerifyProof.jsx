import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, XCircle, ShieldCheck, Fingerprint, Loader2, ArrowLeft } from 'lucide-react';
import EvidenceBadge from '../components/EvidenceBadge';
import { USE_MOCK_API, verifyProofApi, verifyTeachback } from '../services/api';
import { isCredentialTokenShape, verifySkillProofToken } from '../services/proof';
import { isTeachbackToken } from '../services/teachbackDraft';
import { formatCompactId } from '../services/profileStorage';
import { useI18n } from '../hooks/useI18n';

export default function VerifyProof() {
  const { lang } = useI18n();
  const tr = (en, hi) => lang === 'hi' ? hi : en;
  const [token, setToken] = useState('');
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const runVerify = async (candidateToken) => {
    const trimmed = (candidateToken || '').trim();
    if (!trimmed) {
      setError(tr('Paste a verification token to check.', 'सत्यापन के लिए प्रमाणपत्र टोकन पेस्ट करें।'));
      setResult(null);
      return;
    }
    if (!isCredentialTokenShape(trimmed)) {
      setResult(null);
      setError(tr('This does not look like a complete credential token. Copy the full token from the Skill Proof Card or TeachBack credential.', 'यह पूरा प्रमाणपत्र टोकन नहीं लगता। स्किल प्रूफ़ कार्ड या TeachBack से पूरा टोकन कॉपी करें।'));
      return;
    }
    setChecking(true);
    setResult(null);
    setError('');
    try {
      const res = !USE_MOCK_API && isTeachbackToken(trimmed) ? await verifyTeachback(trimmed) : USE_MOCK_API ? await verifySkillProofToken(trimmed) : await verifyProofApi(trimmed);
      setResult(res);
    } catch {
      setResult(null);
      setError(tr('Could not reach or complete verification. Check your connection and try again. No verification result was obtained.', 'सत्यापन पूरा नहीं हो सका। अपना इंटरनेट कनेक्शन जाँचें और फिर प्रयास करें। कोई सत्यापन परिणाम नहीं मिला।'));
    } finally {
      setChecking(false);
    }
  };

  const claims = result?.valid ? result.claims : null;
  const fullAssessment = !USE_MOCK_API && ['judge0','vercel-sandbox'].includes(claims?.codingEngine) && claims?.vivaEngine === 'gemini' && ['production','prod'].includes(claims?.environment);

  return (
    <div className="mx-auto max-w-[920px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f39f7e] bg-[#fbdfd4] px-2.5 py-0.5 text-[11px] font-semibold text-[#97350e] dark:border-[#97350e] dark:bg-[#321205] dark:text-[#f7bfa9]">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            {tr('Skill Credential Check', 'कौशल प्रमाणपत्र सत्यापन')}
          </span>
          <h1 className="font-display mt-2 text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">
            {tr('Verify Skill Credential', 'कौशल प्रमाण सत्यापित करें')}
          </h1>
          <p className="mt-1 text-xs text-[#464646] dark:text-[#8f8f8f]">
            {tr('Validate a signed Skill Proof Card token without exposing private candidate identity fields.', 'निजी पहचान उजागर किए बिना हस्ताक्षरित स्किल प्रूफ़ कार्ड की सत्यता जाँचें।')}
          </p>
        </div>
        <Link to="/" className="lg-pill inline-flex h-8 items-center gap-1.5 px-3.5 text-xs font-medium">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{tr('Overview', 'ओवरव्यू')}</span>
        </Link>
      </div>

      <section className="lg-card rounded-2xl p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runVerify(token);
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="verify-jws-input" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
              {tr('Credential Verification Token', 'प्रमाणपत्र सत्यापन टोकन')}
            </label>
            <textarea
              id="verify-jws-input"
              rows={4}
              value={token}
              onChange={(e) => { setToken(e.target.value); setResult(null); setError(''); }}
              disabled={checking}
              maxLength={12000}
              placeholder={tr('Paste the signed Skill Proof Card token here…', 'यहाँ हस्ताक्षरित स्किल प्रूफ़ कार्ड टोकन पेस्ट करें…')}
              className="code-editor lg-input mt-1.5 w-full rounded-xl p-3 text-xs text-[#252422] dark:text-[#fffcf2]"
            />
          </div>

          <button
            type="submit"
            disabled={checking}
            className="lg-pill-primary inline-flex h-9 items-center gap-1.5 px-5 text-xs font-semibold disabled:opacity-60"
          >
            {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Fingerprint className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{checking ? tr('Verifying…','जाँच हो रही है…') : tr('Verify Credential','प्रमाण सत्यापित करें')}</span>
          </button>
        </form>

        {error && (
          <p role="alert" className="mt-4 rounded-lg border border-dashed border-[#ca4713] bg-[#fbdfd4]/70 px-3.5 py-2.5 text-xs font-medium text-[#652309] dark:border-[#ef7f53] dark:bg-[#321205] dark:text-[#f7bfa9]">
            {error}
          </p>
        )}

        {result && !result.valid && (
          <div role="alert" className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#ca4713] bg-[#fbdfd4]/60 p-4 text-xs text-[#652309] dark:border-[#ef7f53] dark:bg-[#321205]/70 dark:text-[#f7bfa9]">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">{tr('Invalid or Revoked Credential', 'अमान्य प्रमाण')}</p>
              <p className="mt-0.5">{result.reason || 'Signature check failed.'}</p>
            </div>
          </div>
        )}

        {claims?.kind === 'teachback-v1' && <div className="lg-well rounded-xl mt-5 p-4 space-y-2 text-sm">
          <strong>{tr('Server verified linked TeachBack credential','सर्वर ने TeachBack लिंक सत्यापित किया')}</strong>
          <p title={claims.sub}>{tr('Anonymous ID','गुमनाम आईडी')}: <span className="font-mono-tabular">{formatCompactId(claims.sub)}</span> · {claims.teachbackScore}/100</p>
          <p>{claims.environment} · Gemini · {tr('Supplementary only; original 70:30 score unchanged.','केवल पूरक; मूल 70:30 स्कोर नहीं बदलता।')}</p>
          <p className="break-all text-xs">Skill Proof SHA-256: {claims.baseDigest}</p>
        </div>}
        {claims && claims.kind !== 'teachback-v1' && (
          <div className="mt-5 rounded-xl border border-[#e0dcd4] bg-[#f5f3f1] p-5 dark:border-[#34312e] dark:bg-[#161615]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e0dcd4] pb-3 dark:border-[#34312e]">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">
                <CheckCircle2 className="h-4 w-4 text-[#eb5e28]" aria-hidden="true" />
                <span>{fullAssessment ? tr('Verified Skill Credential', 'सत्यापित कौशल प्रमाणपत्र') : USE_MOCK_API ? tr('Preview integrity checked', 'पूर्वावलोकन जाँच सफल') : tr('Verified Standard Assessment', 'सत्यापित मानक मूल्यांकन')}</span>
              </div>
              <EvidenceBadge status={claims.evidenceStatus} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              <div className="lg-well rounded-lg p-3">
                <dt className="text-[11px] text-[#575757] dark:text-[#7a7a7a]">{tr('Anonymous ID', 'गुमनाम आईडी')}</dt>
                <dd title={claims.sub} className="font-mono-tabular mt-1 truncate font-semibold text-[#000000] dark:text-[#e4e4e4]">{formatCompactId(claims.sub)}</dd>
              </div>
              <div className="lg-well rounded-lg p-3">
                <dt className="text-[11px] text-[#575757] dark:text-[#7a7a7a]">{tr('Rubric Score', 'रूब्रिक स्कोर')}</dt>
                <dd className="font-mono-tabular mt-1 font-semibold text-[#000000] dark:text-[#e4e4e4]">{claims.rubricScore}/100</dd>
              </div>
              <div className="lg-well rounded-lg p-3">
                <dt className="text-[11px] text-[#575757] dark:text-[#7a7a7a]">{tr('Hidden Tests', 'छिपे टेस्ट')}</dt>
                <dd className="font-mono-tabular mt-1 font-semibold text-[#000000] dark:text-[#e4e4e4]">{claims.testsPassed}/{claims.testsTotal}</dd>
              </div>
              <div className="lg-well rounded-lg p-3">
                <dt className="text-[11px] text-[#575757] dark:text-[#7a7a7a]">{tr('Verification ID', 'सत्यापन आईडी')}</dt>
                <dd className="font-mono-tabular mt-1 truncate font-semibold text-[#000000] dark:text-[#e4e4e4]">{claims.submissionId || 'N/A'}</dd>
              </div>
              <div className="lg-well rounded-lg p-3">
                <dt className="text-[11px] text-[#575757] dark:text-[#7a7a7a]">{tr('Task', 'टास्क')}</dt>
                <dd className="font-mono-tabular mt-1 truncate font-semibold text-[#000000] dark:text-[#e4e4e4]">{claims.taskId}</dd>
              </div>
              <div className="lg-well rounded-lg p-3">
                <dt className="text-[11px] text-[#575757] dark:text-[#7a7a7a]">{tr('Issued', 'जारी')}</dt>
                <dd className="font-mono-tabular mt-1 font-semibold text-[#000000] dark:text-[#e4e4e4]">
                  {claims.issuedAt ? new Date(claims.issuedAt).toLocaleDateString() : 'Verified'}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </section>
    </div>
  );
}
