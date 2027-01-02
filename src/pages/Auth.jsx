import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Code2,
  ClipboardCheck,
  Users,
  Lock,
  ShieldCheck,
  Eye,
  EyeOff,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { generateBlindId, useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../hooks/useI18n';
import { ENV } from '../services/env';
import BrandLogo from '../components/BrandLogo';
import MfaChallengePanel from '../components/MfaChallengePanel';

const ROLE_META = [
  { id: 'candidate', Icon: Code2, redirect: '/candidate/dashboard' },
  { id: 'reviewer', Icon: ClipboardCheck, redirect: '/reviewer/console', loginOnly: true },
  { id: 'recruiter', Icon: Users, redirect: '/recruiter/dashboard', loginOnly: true },
];

const SPECIALTIES = ['Python / FastAPI', 'Frontend / React', 'Data / SQL', 'Systems / Go'];

export default function Auth({ defaultMode = 'signup' }) {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { signUp, signIn, signOut, signInDemo, requestPasswordReset, completePasswordReset, isSupabaseAuth, session, mfa, mfaChallengeRequired, passwordRecovery } = useAuth();
  const toast = useToast();
  const { lang, setLang, t } = useI18n();
  const a = t.authPage;
  const tr = (en, hi) => (lang === 'hi' ? hi : en);

  const initialRoleParam = searchParams.get('role');
  const initialModeParam = searchParams.get('mode');
  const fromPath = location.state?.from?.pathname;
  const inferredFromPath = fromPath?.startsWith('/recruiter')
    ? 'recruiter'
    : fromPath?.startsWith('/reviewer') || fromPath?.startsWith('/admin')
    ? 'reviewer'
    : 'candidate';

  const [mode, setMode] = useState(
    initialModeParam === 'signin' || initialModeParam === 'signup' ? initialModeParam : defaultMode
  );
  const [role, setRole] = useState(
    mode === 'signup' ? 'candidate' : ROLE_META.some((r) => r.id === initialRoleParam) ? initialRoleParam : inferredFromPath
  );

  // Keep mode & URL ?role= param in sync if route (/login vs /signup) or query changes
  useEffect(() => {
    const next =
      initialModeParam === 'signin' || initialModeParam === 'signup'
        ? initialModeParam
        : defaultMode;
    setMode(next);
    setError('');
    setInfo('');
    if (next === 'signup') {
      setRole('candidate');
    } else if (ROLE_META.some((r) => r.id === initialRoleParam)) {
      setRole(initialRoleParam);
    }
  }, [defaultMode, initialModeParam, initialRoleParam]);

  const switchMode = (nextMode) => {
    setForgotView(false);
    setShowPassword(false);
    if (nextMode === mode) return;
    setMode(nextMode);
    if (nextMode === 'signup' && role !== 'candidate') {
      setRole('candidate');
    }
    setError('');
    setInfo('');
    const nextPath = nextMode === 'signin' ? '/login' : '/signup';
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('mode');
    const query = nextParams.toString();
    navigate(query ? `${nextPath}?${query}` : nextPath, {
      replace: true,
      state: location.state,
    });
  };
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [college, setCollege] = useState('');
  const [organization, setOrganization] = useState('');
  const [specialty, setSpecialty] = useState(SPECIALTIES[0]);
  const [agreed, setAgreed] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [pendingMfa, setPendingMfa] = useState(null);
  const [forgotView, setForgotView] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const isRecoveryView = Boolean(passwordRecovery || initialModeParam === 'recovery' || (typeof window !== 'undefined' && window.location.hash.includes('type=recovery')));

  const roles = useMemo(
    () => ROLE_META.map((m) => ({ ...m, ...a.roles[m.id] })),
    [a]
  );
  const isStaffRedirect = mode === 'signin' && (initialRoleParam === 'recruiter' || initialRoleParam === 'reviewer');
  const activeRole = useMemo(() => roles.find((r) => r.id === role) || roles[0], [roles, role]);
  const previewRole = useMemo(() => roles.find((r) => r.id === 'candidate') || roles[0], [roles]);
  const previewBlindId = useMemo(
    () => (!ENV.useMockApi && !isSupabaseAuth ? 'BC-104' : generateBlindId(email || fullName || 'beyondcampus')),
    [email, fullName, isSupabaseAuth]
  );

  const resolveDestination = (targetRole) => {
    const normalized = targetRole === 'admin' ? 'reviewer' : targetRole;
    const fallback = ROLE_META.find((r) => r.id === normalized)?.redirect || '/';
    if (!fromPath) return fallback;
    if (normalized === 'candidate' && fromPath.startsWith('/candidate')) return fromPath;
    if (normalized === 'recruiter' && fromPath.startsWith('/recruiter')) return fromPath;
    if (normalized === 'reviewer' && (fromPath.startsWith('/reviewer') || fromPath.startsWith('/admin'))) {
      return fromPath;
    }
    return fallback;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setInfo('');
    if (!email.trim() || !email.includes('@')) {
      setError(a.errInvalidEmail);
      toast.error(t.toasts.checkFieldsTitle, a.errInvalidEmail);
      return;
    }
    if (password.length < 6) {
      setError(a.errShortPassword);
      toast.error(t.toasts.checkFieldsTitle, a.errShortPassword);
      return;
    }
    if (mode === 'signup' && role !== 'candidate') {
      const msg = 'Candidate signup only.';
      setError(msg);
      toast.error(t.toasts.signUpFailedTitle, msg);
      return;
    }
    if (mode === 'signup' && !agreed) {
      setError(a.errAgreePledge);
      toast.error(t.toasts.checkFieldsTitle, a.errAgreePledge);
      return;
    }

    setSubmitting(true);
    try {
      let targetRole = role;
      if (mode === 'signup') {
        const res = await signUp({ role, email: email.trim(), password, fullName: fullName.trim(), college: college.trim(), organization: organization.trim(), specialty });
        if (res?.error) {
          setError(res.error.message);
          toast.error(t.toasts.signUpFailedTitle, res.error.message);
          return;
        }
        if (res?.requiresConfirmation) {
          setInfo(a.infoVerifyInbox);
          toast.info(t.toasts.verifyEmailTitle, a.infoVerifyInbox, { duration: 7000 });
          return;
        }
        toast.success(
          t.toasts.signedUpTitle,
          t.toasts.signedUpMsgTpl.replace('{id}', res?.session?.id || previewBlindId)
        );
      } else {
        const res = await signIn({
          role: isSupabaseAuth && !isStaffRedirect ? undefined : role,
          email: email.trim(),
          password,
        });
        if (res?.error) {
          setError(res.error.message);
          toast.error(t.toasts.signInFailedTitle, res.error.message);
          return;
        }
        if (res?.role) targetRole = res.role;
        const activeName = res?.session?.user?.user_metadata?.full_name || res?.session?.user?.email || email.trim();
        const activeId = targetRole === 'candidate' ? previewBlindId : targetRole === 'reviewer' ? 'REV-01' : 'REC-01';
        if (res?.mfaRequired) {
          setPendingMfa({
            targetRole,
            factors: res.factors || mfa.factors || [],
            activeName,
            activeId,
          });
          return;
        }
        const resolvedRoleLabel = a.roles[targetRole]?.label || activeRole.label;
        toast.success(
          t.toasts.signedInTitle,
          t.toasts.signedInMsgTpl
            .replace('{name}', activeName)
            .replace('{role}', resolvedRoleLabel)
            .replace('{id}', activeId)
        );
      }
      navigate(resolveDestination(targetRole), { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoQuick = (demoRole) => {
    const res = signInDemo({ role: demoRole });
    const roleLabel = a.roles[demoRole]?.label || demoRole;
    toast.success(
      t.toasts.demoSignedInTitle,
      t.toasts.demoSignedInMsgTpl
        .replace('{role}', roleLabel)
        .replace('{id}', res?.session?.id || '')
    );
    navigate(resolveDestination(demoRole), { replace: true });
  };

  const inputClass =
    'lg-input mt-1.5 h-10 w-full rounded-lg px-3.5 text-sm text-[#252422] placeholder:text-[#928c84] focus:border-[#eb5e28] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/25 dark:text-[#fffcf2] dark:placeholder:text-[#807d76] dark:focus:border-[#ef7f53]';

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <section className="bc-enter overflow-hidden rounded-2xl border border-[#e0dcd4] bg-gradient-to-b from-[#fffefc] to-[#fffcf2] shadow-[0_14px_38px_-18px_rgba(37,36,34,0.12)] lg:col-span-7 dark:border-[#403d39] dark:from-[#252422] dark:to-[#1e1d1b] dark:shadow-[0_18px_42px_-20px_rgba(7,7,7,0.85)]">
          <div aria-hidden="true" className="h-[3px] w-full bg-gradient-to-r from-[#eb5e28] via-[#ef7f53] to-[#f7bfa9]" />
          <div className="p-6 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <BrandLogo size="sm" showDivider />
            <div
              role="tablist"
              aria-label={a.selectRole}
              className="lg-group relative inline-grid h-9 w-full grid-cols-2 items-center p-0.5 sm:w-[264px]"
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-full bg-[#eb5e28] shadow-[0_1px_3px_rgba(235,94,40,0.3)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  mode === 'signin' ? 'translate-x-full' : 'translate-x-0'
                }`}
              />
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => switchMode('signup')}
                className={`relative z-10 inline-flex h-full items-center justify-center rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] ${
                  mode === 'signup'
                    ? 'text-[#1a1917]'
                    : 'text-[#6a655e] hover:text-[#252422] dark:text-[#aba8a4] dark:hover:text-[#fffcf2]'
                }`}
              >
                {a.createAccountTab}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                onClick={() => switchMode('signin')}
                className={`relative z-10 inline-flex h-full items-center justify-center rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] ${
                  mode === 'signin'
                    ? 'text-[#1a1917]'
                    : 'text-[#6a655e] hover:text-[#252422] dark:text-[#aba8a4] dark:hover:text-[#fffcf2]'
                }`}
              >
                {a.signInTab}
              </button>
            </div>
          </div>

          <h1 className="font-display mt-6 text-2xl font-semibold tracking-[-0.025em] text-[#252422] sm:text-3xl dark:text-[#fffcf2]">
            {isRecoveryView
              ? tr('Set a New Password', 'नया पासवर्ड सेट करें')
              : forgotView
              ? tr('Reset Your Password', 'पासवर्ड रीसेट करें')
              : mode === 'signup'
              ? a.createRoleTitleTpl.replace('{role}', previewRole.label)
              : isStaffRedirect
              ? a.signInRoleTitleTpl.replace('{role}', activeRole.label)
              : a.signInTab}
          </h1>
          <p className="font-serif-note mt-1.5 text-[15px] text-[#6a655e] dark:text-[#b6b2ad]">
            {isRecoveryView
              ? tr('Choose a strong new password (minimum 6 characters) for your account.', 'अपने खाते के लिए कम से कम 6 अक्षरों का नया पासवर्ड चुनें।')
              : forgotView
              ? tr('Enter your registered email and we will send you a password reset link.', 'अपना पंजीकृत ईमेल दर्ज करें; हम आपको रीसेट लिंक भेजेंगे।')
              : mode === 'signin'
              ? a.signInSubhead || previewRole.shortDesc
              : previewRole.shortDesc}
          </p>

          {isSupabaseAuth && !isRecoveryView && !forgotView && (
            <p className="mt-3 text-xs leading-relaxed text-[#575757] dark:text-[#b6b2ad]">
              {tr('Candidates can create an account. Recruiters, reviewers and admins sign in using an account provided by their administrator.', 'उम्मीदवार अपना खाता बना सकते हैं। भर्तीकर्ता, समीक्षक और एडमिन अपने प्रशासक द्वारा दिए गए खाते से साइन इन करें।')}
            </p>
          )}

          {isRecoveryView ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (submitting) return;
                setError('');
                setInfo('');
                if (newPassword.length < 6) {
                  setError(a.errShortPassword);
                  return;
                }
                if (newPassword !== confirmPassword) {
                  setError(tr('Passwords do not match.', 'दोनों पासवर्ड मेल नहीं खा रहे।'));
                  return;
                }
                setSubmitting(true);
                try {
                  const res = await completePasswordReset(newPassword);
                  if (res?.error) {
                    setError(res.error.message);
                    toast.error(tr('Reset Failed', 'रीसेट विफल'), res.error.message);
                    return;
                  }
                  toast.success(tr('Password Updated', 'पासवर्ड अपडेट हुआ'), tr('You can now continue with your new password.', 'आप अब नए पासवर्ड के साथ आगे बढ़ सकते हैं।'));
                  navigate(resolveDestination(session?.role || 'candidate'), { replace: true });
                } finally {
                  setSubmitting(false);
                }
              }}
              className="mt-6 space-y-4"
              noValidate
            >
              <div>
                <label htmlFor="recovery-password" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                  {tr('New Password', 'नया पासवर्ड')}
                </label>
                <input
                  id="recovery-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={a.passwordPlaceholder}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="recovery-password-confirm" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                  {tr('Confirm New Password', 'नये पासवर्ड की पुष्टि करें')}
                </label>
                <input
                  id="recovery-password-confirm"
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={a.passwordPlaceholder}
                  className={inputClass}
                />
              </div>
              {error && (
                <p role="alert" className="rounded-lg border border-dashed border-[#ca4713] bg-[#fbdfd4]/70 px-3 py-2 text-xs font-medium text-[#652309] dark:border-[#ef7f53] dark:bg-[#321205] dark:text-[#f7bfa9]">
                  {error}
                </p>
              )}
              <button type="submit" disabled={submitting} className="lg-pill-primary inline-flex h-10 w-full items-center justify-center gap-2 px-5 text-sm font-semibold disabled:opacity-60">
                {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>{tr('Update Password & Continue', 'पासवर्ड अपडेट कर आगे बढ़ें')}</span>
                {!submitting && <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
              </button>
            </form>
          ) : forgotView ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (submitting) return;
                setError('');
                setInfo('');
                setSubmitting(true);
                try {
                  const res = await requestPasswordReset(email);
                  if (res?.error) {
                    setError(res.error.message);
                    toast.error(tr('Reset Failed', 'रीसेट विफल'), res.error.message);
                    return;
                  }
                  const msg = tr(
                    `Password reset link sent to ${email.trim()}. Open your email inbox to set a new password.`,
                    `${email.trim()} पर पासवर्ड रीसेट लिंक भेजा गया है। नया पासवर्ड सेट करने के लिए अपना ईमेल देखें।`
                  );
                  setInfo(msg);
                  toast.success(tr('Reset Link Sent', 'रीसेट लिंक भेजा गया'), msg);
                } finally {
                  setSubmitting(false);
                }
              }}
              className="mt-6 space-y-4"
              noValidate
            >
              <div>
                <label htmlFor="forgot-email" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                  {a.emailLabel}
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className={inputClass}
                />
              </div>
              {error && (
                <p role="alert" className="rounded-lg border border-dashed border-[#ca4713] bg-[#fbdfd4]/70 px-3 py-2 text-xs font-medium text-[#652309] dark:border-[#ef7f53] dark:bg-[#321205] dark:text-[#f7bfa9]">
                  {error}
                </p>
              )}
              {info && (
                <p role="status" className="rounded-lg border border-[#e0dcd4] bg-[#f5f3f1] px-3 py-2 text-xs font-medium text-[#252422] dark:border-[#403d39] dark:bg-[#161615] dark:text-[#fffcf2]">
                  {info}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <button type="submit" disabled={submitting} className="lg-pill-primary inline-flex h-10 flex-1 items-center justify-center gap-2 px-5 text-sm font-semibold disabled:opacity-60">
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>{tr('Send Reset Link', 'रीसेट लिंक भेजें')}</span>
                  {!submitting && <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  onClick={() => { setForgotView(false); setError(''); setInfo(''); }}
                  className="lg-pill inline-flex h-10 items-center px-4 text-xs font-medium"
                >
                  {tr('Back to Sign in', 'साइन इन पर लौटें')}
                </button>
              </div>
            </form>
          ) : (pendingMfa || mfaChallengeRequired) ? (
            <div className="mt-6">
              <MfaChallengePanel
                factors={pendingMfa?.factors?.length ? pendingMfa.factors : mfa.factors}
                onVerified={() => {
                  const destRole = pendingMfa?.targetRole || session?.role || 'candidate';
                  const resolvedRoleLabel = a.roles[destRole]?.label || destRole;
                  toast.success(
                    t.toasts.signedInTitle,
                    t.toasts.signedInMsgTpl
                      .replace('{name}', pendingMfa?.activeName || session?.fullName || session?.email || '')
                      .replace('{role}', resolvedRoleLabel)
                      .replace('{id}', pendingMfa?.activeId || session?.id || '')
                  );
                  setPendingMfa(null);
                  navigate(resolveDestination(destRole), { replace: true });
                }}
                onCancel={async () => {
                  await signOut();
                  setPendingMfa(null);
                }}
              />
            </div>
          ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                  {a.fullNameLabel} {role === 'candidate' && <span className="font-mono-tabular text-[11px] text-[#6a655e] dark:text-[#928c84]">{a.vaultedNote}</span>}
                </label>
                <input id="auth-name" type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder={lang === 'hi' ? (role === 'candidate' ? 'अनन्या देशमुख' : role === 'reviewer' ? 'प्रिया कुलकर्णी' : 'रोहन मेहता') : (role === 'candidate' ? 'Ananya Deshmukh' : role === 'reviewer' ? 'Priya Kulkarni' : 'Rohan Mehta')} className={inputClass} />
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">{a.emailLabel}</label>
                <input id="auth-email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@domain.com" className={inputClass} />
              </div>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="auth-password" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">{a.passwordLabel}</label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => { setForgotView(true); setError(''); setInfo(''); }}
                      className="text-[11px] font-semibold text-[#eb5e28] hover:underline dark:text-[#ef7f53]"
                    >
                      {tr('Forgot password?', 'पासवर्ड भूल गए?')}
                    </button>
                  )}
                </div>
                <div className="relative mt-1.5">
                  <input
                    id="auth-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={a.passwordPlaceholder}
                    className={`${inputClass.replace('mt-1.5 ', '')} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-pressed={showPassword}
                    aria-controls="auth-password"
                    aria-label={
                      showPassword
                        ? lang === 'hi' ? 'पासवर्ड छिपाएँ' : 'Hide password'
                        : lang === 'hi' ? 'पासवर्ड दिखाएँ' : 'Show password'
                    }
                    title={
                      showPassword
                        ? lang === 'hi' ? 'पासवर्ड छिपाएँ' : 'Hide password'
                        : lang === 'hi' ? 'पासवर्ड दिखाएँ' : 'Show password'
                    }
                    className="absolute inset-y-0 right-1 inline-flex w-8 items-center justify-center rounded-md text-[#6a655e] transition-colors hover:text-[#252422] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eb5e28] dark:text-[#928c84] dark:hover:text-[#fffcf2]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {mode === 'signup' && role === 'candidate' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="auth-college" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">{a.collegeLabel}</label>
                  <input id="auth-college" type="text" value={college} onChange={(e) => setCollege(e.target.value)} placeholder={a.collegePlaceholder} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="auth-lang" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">{a.assessmentLangLabel}</label>
                  <select id="auth-lang" value={lang} onChange={(e) => setLang(e.target.value)} className={inputClass}>
                    <option value="en">English (EN)</option>
                    <option value="hi">हिन्दी (HI)</option>
                  </select>
                </div>
              </div>
            )}

            {mode === 'signup' && role === 'reviewer' && (
              <div>
                <label htmlFor="auth-specialty" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">{a.specialtyLabel}</label>
                <select id="auth-specialty" value={specialty} onChange={(e) => setSpecialty(e.target.value)} className={inputClass}>
                  {SPECIALTIES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            )}

            {mode === 'signup' && role === 'recruiter' && (
              <div>
                <label htmlFor="auth-org" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">{a.orgLabel}</label>
                <input id="auth-org" type="text" value={organization} onChange={(e) => setOrganization(e.target.value)} placeholder={a.orgPlaceholder} className={inputClass} />
              </div>
            )}

            {mode === 'signup' && (
              <label className="lg-well flex cursor-pointer items-start gap-2.5 rounded-lg p-3 text-xs text-[#403d39] dark:text-[#ccc5b9]">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-3.5 w-3.5 accent-[#eb5e28]" />
                <span>{activeRole.pledge}</span>
              </label>
            )}

            {error && (
              <p role="alert" className="rounded-lg border border-dashed border-[#ca4713] bg-[#fbdfd4]/70 px-3 py-2 text-xs font-medium text-[#652309] dark:border-[#ef7f53] dark:bg-[#321205] dark:text-[#f7bfa9]">
                {error}
              </p>
            )}

            {info && (
              <p role="status" className="rounded-lg border border-[#e0dcd4] bg-[#f5f3f1] px-3 py-2 text-xs font-medium text-[#252422] dark:border-[#403d39] dark:bg-[#161615] dark:text-[#fffcf2]">
                {info}
              </p>
            )}

            <button type="submit" disabled={submitting} className="lg-pill-primary inline-flex h-10 w-full items-center justify-center gap-2 px-5 text-sm font-semibold disabled:opacity-60">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              <span>
                {mode === 'signup'
                  ? a.submitCreateTpl.replace('{role}', previewRole.label)
                  : a.signInTab}
              </span>
              {!submitting && <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
            </button>

            <p className="pt-1 text-center text-xs text-[#6a655e] dark:text-[#928c84]">
              {mode === 'signin' ? (
                <>
                  {a.newHerePrompt}{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="font-semibold text-[#eb5e28] underline-offset-4 hover:underline dark:text-[#ef7f53]"
                  >
                    {a.createAccountTab}
                  </button>
                </>
              ) : (
                <>
                  {a.alreadyHavePrompt}{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="font-semibold text-[#eb5e28] underline-offset-4 hover:underline dark:text-[#ef7f53]"
                  >
                    {a.signInTab}
                  </button>
                </>
              )}
            </p>
          </form>
          )}

          <div className="mt-5 border-t border-[#e0dcd4] pt-4 dark:border-[#34312e]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6a655e] dark:text-[#928c84]">
              <span>{isSupabaseAuth ? a.liveSupabase : a.localDemoMode}</span>
              {!isSupabaseAuth && <div className="flex flex-wrap gap-1.5">
                {roles.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleDemoQuick(r.id)}
                    className="lg-pill px-2.5 py-1 text-[11px] font-medium"
                  >
                    {a.demoBtnPrefix} {r.label}
                  </button>
                ))}
              </div>}
            </div>
          </div>
          </div>
        </section>

        <aside className="space-y-4 lg:col-span-5">
          <div className="bc-enter bc-delay-1 rounded-2xl border border-[#e0dcd4] bg-[#f5f3f1] p-6 shadow-[0_8px_28px_-16px_rgba(37,36,34,0.1)] dark:border-[#34312e] dark:bg-[#1e1d1b]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tabular text-[11px] text-[#6a655e] dark:text-[#928c84]">{a.identityPreview}</span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f39f7e] bg-[#fbdfd4] px-2.5 py-0.5 text-[11px] font-semibold text-[#97350e] dark:border-[#97350e] dark:bg-[#321205] dark:text-[#f7bfa9]">
                {isStaffRedirect ? activeRole.label : previewRole.label}
              </span>
            </div>

            <div className="mt-4 rounded-xl border border-[#e0dcd4] bg-[#fffefc] p-4 dark:border-[#34312e] dark:bg-[#161615]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="block text-[11px] text-[#6a655e] dark:text-[#928c84]">{a.publicBlindId}</span>
                  <span className="font-mono-tabular mt-0.5 block text-xl font-semibold text-[#252422] dark:text-[#fffcf2]">{previewBlindId}</span>
                </div>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#f39f7e] bg-[#fbdfd4]/65 text-[#ca4713] dark:border-[#652309] dark:bg-[#321205] dark:text-[#f39f7e]">
                  <EyeOff className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                </span>
              </div>
              <div className="mt-3 flex items-center gap-2 border-t border-[#e0dcd4] pt-3 text-xs text-[#6a655e] dark:border-[#34312e] dark:text-[#b6b2ad]">
                <Lock className="h-3.5 w-3.5 shrink-0 text-[#eb5e28]" strokeWidth={1.5} aria-hidden="true" />
                <span>{a.nameSealed}</span>
              </div>
            </div>

            <ul className="mt-5 space-y-3">
              {previewRole.perks.map((perk) => (
                <li key={perk} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#403d39] dark:text-[#ccc5b9]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#eb5e28] dark:text-[#ef7f53]" strokeWidth={1.6} aria-hidden="true" />
                  <span>{perk}</span>
                </li>
              ))}
            </ul>

            <div className="mt-5 flex items-center gap-2 border-t border-[#e0dcd4] pt-4 text-xs text-[#6a655e] dark:border-[#34312e] dark:text-[#928c84]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#eb5e28]" strokeWidth={1.5} aria-hidden="true" />
              <span>{a.zeroWebcamNote}</span>
            </div>
          </div>

          {session && (
            <div className="rounded-xl border border-[#e0dcd4] bg-[#fffcf2] p-4 text-xs dark:border-[#403d39] dark:bg-[#1e1d1b]">
              <p className="text-[#403d39] dark:text-[#b6b2ad]">
                {a.activeSessionLabel} <span className="font-mono-tabular font-semibold text-[#252422] dark:text-[#fffcf2]">{session.id}</span> ({a.roles[session.role]?.label || session.role})
              </p>
              <Link to={ROLE_META.find((r) => r.id === session.role)?.redirect || '/candidate/dashboard'} className="mt-2 inline-flex items-center gap-1 font-semibold text-[#eb5e28] hover:underline dark:text-[#ef7f53]">
                <span>{a.openWorkspace}</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
