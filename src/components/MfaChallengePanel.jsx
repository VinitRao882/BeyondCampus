import { useEffect, useState } from 'react';
import { ArrowRight, Loader2, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../hooks/useI18n';

export default function MfaChallengePanel({ factors = [], onVerified, onCancel }) {
  const { verifyTotp } = useAuth();
  const { lang } = useI18n();
  const tr = (en, hi) => (lang === 'hi' ? hi : en);

  const [selectedFactorId, setSelectedFactorId] = useState(factors[0]?.id || '');
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (factors.length > 0 && !factors.some((f) => f.id === selectedFactorId)) {
      setSelectedFactorId(factors[0].id);
    }
  }, [factors, selectedFactorId]);

  const handleVerify = async (e) => {
    e.preventDefault();
    if (submitting || !selectedFactorId) return;
    setError('');
    setSubmitting(true);
    try {
      const { error: err } = await verifyTotp({ factorId: selectedFactorId, code });
      if (err) {
        setError(err.message || tr('Invalid 6-digit code. Try again.', 'अमान्य 6-अंकीय कोड। फिर से प्रयास करें।'));
        return;
      }
      onVerified?.();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleVerify} className="space-y-4">
      <div className="lg-well flex items-start gap-3 rounded-xl p-4">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#f39f7e] bg-[#fbdfd4] text-[#97350e] dark:border-[#97350e] dark:bg-[#321205] dark:text-[#f7bfa9]">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold text-[#252422] dark:text-[#fffcf2]">
            {tr('Two-Factor Authentication Required', 'दो-चरणीय प्रमाणीकरण आवश्यक है')}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-[#6a655e] dark:text-[#928c84]">
            {tr(
              'Enter the 6-digit code from your authenticator app to unlock this workspace.',
              'इस कार्यक्षेत्र को खोलने के लिए अपने ऑथेंटिकेटर ऐप का 6-अंकीय कोड दर्ज करें।'
            )}
          </p>
        </div>
      </div>

      {factors.length > 1 && (
        <div>
          <label htmlFor="mfa-factor-select" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
            {tr('Authenticator Device', 'ऑथेंटिकेटर डिवाइस')}
          </label>
          <select
            id="mfa-factor-select"
            value={selectedFactorId}
            onChange={(e) => setSelectedFactorId(e.target.value)}
            className="lg-input mt-1.5 h-10 w-full rounded-lg px-3.5 text-sm text-[#252422] dark:text-[#fffcf2]"
          >
            {factors.map((f) => (
              <option key={f.id} value={f.id}>
                {f.friendly_name || tr('Authenticator App', 'ऑथेंटिकेटर ऐप')}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label htmlFor="mfa-code-input" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
          {tr('6-Digit Verification Code', '6-अंकीय सत्यापन कोड')}
        </label>
        <input
          id="mfa-code-input"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          required
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="000000"
          className="lg-input font-mono-tabular mt-1.5 h-11 w-full rounded-lg px-4 text-center text-lg font-semibold tracking-[0.35em] text-[#252422] focus:border-[#eb5e28] focus:outline-none dark:text-[#fffcf2]"
        />
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-dashed border-[#ca4713] bg-[#fbdfd4]/70 px-3 py-2 text-xs font-medium text-[#652309] dark:border-[#ef7f53] dark:bg-[#321205] dark:text-[#f7bfa9]">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={submitting || code.length !== 6}
          className="lg-pill-primary inline-flex h-10 flex-1 items-center justify-center gap-2 px-5 text-sm font-semibold disabled:opacity-60"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          <span>{submitting ? tr('Verifying…', 'जाँच हो रही है…') : tr('Verify & Continue', 'सत्यापित करें और आगे बढ़ें')}</span>
          {!submitting && <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
        </button>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="lg-pill inline-flex h-10 items-center gap-1.5 px-4 text-xs font-medium"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tr('Sign out', 'साइन आउट')}</span>
          </button>
        )}
      </div>
    </form>
  );
}
