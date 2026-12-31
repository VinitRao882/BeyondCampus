import { useState } from 'react';
import { CheckCircle2, Copy, Check, KeyRound, Loader2, ShieldCheck, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../hooks/useI18n';
import { BRAND } from '../config/brand';

export default function MfaSettingsCard() {
  const { isSupabaseAuth, mfa, enrollTotp, verifyTotp, unenrollTotp } = useAuth();
  const { lang } = useI18n();
  const toast = useToast();
  const tr = (en, hi) => (lang === 'hi' ? hi : en);

  const [enrolling, setEnrolling] = useState(false);
  const [setupData, setSetupData] = useState(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [removingId, setRemovingId] = useState('');
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [error, setError] = useState('');

  const factors = mfa?.factors || [];
  const isEnabled = factors.length > 0;
  const isAal2 = mfa?.currentLevel === 'aal2';

  const handleStartEnroll = async () => {
    setError('');
    setEnrolling(true);
    try {
      const { data, error: err } = await enrollTotp(`${BRAND.name} Authenticator`);
      if (err) {
        setError(err.message || tr('Could not initialize 2FA setup.', '2FA सेटअप शुरू नहीं हो सका।'));
        return;
      }
      setSetupData(data);
      setVerifyCode('');
    } finally {
      setEnrolling(false);
    }
  };

  const handleConfirmEnroll = async (e) => {
    e.preventDefault();
    if (!setupData?.factorId || verifying) return;
    setError('');
    setVerifying(true);
    try {
      const { error: err } = await verifyTotp({ factorId: setupData.factorId, code: verifyCode });
      if (err) {
        setError(err.message || tr('Invalid 6-digit code. Check your authenticator app.', 'अमान्य 6-अंकीय कोड। ऐप में कोड जाँचें।'));
        return;
      }
      setSetupData(null);
      setVerifyCode('');
      toast.success(
        tr('2FA Enabled', '2FA सक्रिय हुआ'),
        tr('Authenticator verification is now active on your account.', 'आपके खाते पर ऑथेंटिकेटर 2FA अब सक्रिय है।')
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleUnenroll = async (factorId) => {
    setError('');
    setRemovingId(factorId);
    try {
      const { error: err } = await unenrollTotp(factorId);
      if (err) {
        setError(err.message || tr('Could not remove authenticator.', 'ऑथेंटिकेटर हटाया नहीं जा सका।'));
        return;
      }
      toast.info(
        tr('2FA Removed', '2FA हटाया गया'),
        tr('Password-only login restored for this account.', 'इस खाते के लिए पासवर्ड लॉगिन बहाल किया गया।')
      );
    } finally {
      setRemovingId('');
    }
  };

  const handleCopySecret = async () => {
    if (!setupData?.secret) return;
    try {
      await navigator.clipboard.writeText(setupData.secret);
      setCopiedSecret(true);
      window.setTimeout(() => setCopiedSecret(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="lg-card rounded-2xl p-6 lg:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-[#eb5e28]" strokeWidth={1.6} aria-hidden="true" />
          <div>
            <h2 className="font-display text-base font-semibold text-[#252422] dark:text-[#fffcf2]">
              {tr('Multi-Factor Authentication (2FA)', 'मल्टी-फ़ैक्टर प्रमाणीकरण (2FA)')}
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[#6a655e] dark:text-[#928c84]">
              {tr(
                'Protect Candidate, Recruiter, and Admin sessions with an Authenticator App (TOTP) 6-digit code.',
                'ऑथेंटिकेटर ऐप (TOTP) के 6-अंकीय कोड से अपने खाते को सुरक्षित करें।'
              )}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${
            isEnabled
              ? 'border-[#16a34a]/40 bg-[#16a34a]/10 text-[#15803d] dark:border-[#4ade80]/30 dark:text-[#86efac]'
              : 'border-[#e0dcd4] bg-[#f5f3f1] text-[#6a655e] dark:border-[#34312e] dark:bg-[#161615] dark:text-[#928c84]'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {isEnabled
              ? isAal2
                ? tr('AAL2 · 2FA Active', 'AAL2 · 2FA सक्रिय')
                : tr('Enrolled · AAL1', 'सक्रिय · AAL1')
              : tr('AAL1 · Not Enabled', 'AAL1 · निष्क्रिय')}
          </span>
        </span>
      </div>

      {!isSupabaseAuth ? (
        <p className="lg-well mt-4 rounded-xl px-4 py-3 text-xs text-[#6a655e] dark:text-[#928c84]">
          {tr(
            '2FA setup uses live Supabase Auth TOTP factors and activates automatically when connected.',
            'लाइव Supabase Auth से जुड़ने पर 2FA सेटअप स्वतः उपलब्ध होता है।'
          )}
        </p>
      ) : (
        <div className="mt-5 space-y-4">
          {factors.length > 0 && (
            <div className="space-y-2">
              {factors.map((f) => (
                <div
                  key={f.id}
                  className="lg-well flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-[#16a34a] dark:text-[#4ade80]" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-[#252422] dark:text-[#fffcf2]">
                        {f.friendly_name || tr('Authenticator App (TOTP)', 'ऑथेंटिकेटर ऐप (TOTP)')}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-[#6a655e] dark:text-[#928c84]">
                        {tr('Verified factor', 'सत्यापित फ़ैक्टर')} · {f.id.slice(0, 8)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={removingId === f.id}
                    onClick={() => handleUnenroll(f.id)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#ca4713]/60 bg-[#fbdfd4]/70 px-3.5 text-[11px] font-semibold text-[#652309] hover:bg-[#f7bfa9] disabled:opacity-50 dark:border-[#ef7f53]/60 dark:bg-[#321205] dark:text-[#f7bfa9]"
                  >
                    {removingId === f.id ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : <Trash2 className="h-3 w-3" aria-hidden="true" />}
                    <span>{tr('Disable 2FA', '2FA बंद करें')}</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          {setupData ? (
            <form onSubmit={handleConfirmEnroll} className="rounded-xl border border-[#e0dcd4] bg-[#f5f3f1] p-5 dark:border-[#34312e] dark:bg-[#161615]">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-[auto_1fr] md:items-center">
                {setupData.qrCode && (
                  <div className="inline-flex rounded-xl border border-[#e0dcd4] bg-white p-3">
                    <img
                      src={setupData.qrCode}
                      alt={tr('Scan with Google Authenticator or Authy', 'ऑथेंटिकेटर ऐप से स्कैन करें')}
                      className="h-36 w-36"
                    />
                  </div>
                )}
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-[#252422] dark:text-[#fffcf2]">
                    {tr('1. Scan the QR code in Google Authenticator, Authy, or 1Password', '1. ऑथेंटिकेटर ऐप में यह QR कोड स्कैन करें')}
                  </p>
                  {setupData.secret && (
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="font-mono-tabular rounded-lg border border-[#d6d0c6] bg-white px-2.5 py-1.5 text-[11px] text-[#252422] dark:border-[#403d39] dark:bg-[#252422] dark:text-[#fffcf2]">
                        {setupData.secret}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopySecret}
                        className="lg-pill inline-flex h-8 items-center gap-1 px-3 text-[11px] font-medium"
                      >
                        {copiedSecret ? <Check className="h-3 w-3" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
                        <span>{copiedSecret ? tr('Copied', 'कॉपी हुआ') : tr('Copy key', 'कुंजी कॉपी करें')}</span>
                      </button>
                    </div>
                  )}
                  <div className="pt-1">
                    <label htmlFor="mfa-enroll-code" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                      {tr('2. Enter the 6-digit code to activate 2FA', '2. सक्रिय करने के लिए 6-अंकीय कोड दर्ज करें')}
                    </label>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <input
                        id="mfa-enroll-code"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={verifyCode}
                        onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        className="lg-input font-mono-tabular h-9 w-36 rounded-lg px-3 text-center text-sm font-semibold tracking-[0.25em] text-[#252422] dark:text-[#fffcf2]"
                      />
                      <button
                        type="submit"
                        disabled={verifying || verifyCode.length !== 6}
                        className="lg-pill-primary inline-flex h-9 items-center gap-1.5 px-4 text-xs font-semibold disabled:opacity-60"
                      >
                        {verifying && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                        <span>{tr('Verify & Enable 2FA', 'सत्यापित कर 2FA चालू करें')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setSetupData(null); setError(''); }}
                        className="lg-pill h-9 px-3.5 text-xs font-medium"
                      >
                        {tr('Cancel', 'रद्द करें')}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={enrolling}
                onClick={handleStartEnroll}
                className="lg-pill-primary inline-flex h-9 items-center gap-1.5 px-4 text-xs font-semibold disabled:opacity-60"
              >
                {enrolling ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{isEnabled ? tr('Add Another Authenticator', 'नया ऑथेंटिकेटर जोड़ें') : tr('Enable Authenticator App (2FA)', 'ऑथेंटिकेटर ऐप (2FA) चालू करें')}</span>
              </button>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg border border-dashed border-[#ca4713] bg-[#fbdfd4]/70 px-3 py-2 text-xs font-medium text-[#652309] dark:border-[#ef7f53] dark:bg-[#321205] dark:text-[#f7bfa9]">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
