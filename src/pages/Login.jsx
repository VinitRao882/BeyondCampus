import { useEffect, useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  ShieldCheck,
  LogIn,
  UserPlus,
  Code2,
  ClipboardCheck,
  Users,
  ArrowLeft,
  Loader2,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useI18n } from '../hooks/useI18n';

const ROLE_HOME = {
  candidate: '/candidate/task',
  reviewer: '/reviewer/console',
  recruiter: '/recruiter/dashboard',
};

export default function Login() {
  const { t } = useI18n();
  const {
    isAuthenticated,
    role,
    isSupabaseAuth,
    signInWithPassword,
    signUpWithPassword,
    signInDemo,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const fromPath = location.state?.from?.pathname;

  useEffect(() => {
    if (isAuthenticated && fromPath) {
      navigate(fromPath, { replace: true });
    }
  }, [isAuthenticated, fromPath, navigate]);

  const handleSupabaseSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);

    try {
      const action = mode === 'signin' ? signInWithPassword : signUpWithPassword;
      const { data, error } = await action({ email, password });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      if (mode === 'signup' && !data?.session) {
        setInfoMsg(t.auth.confirmEmailSent);
        return;
      }
      navigate(fromPath || ROLE_HOME[role] || '/', { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = (selectedRole) => {
    signInDemo(selectedRole);
    navigate(fromPath || ROLE_HOME[selectedRole] || '/', { replace: true });
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:px-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{t.task.backHome}</span>
      </Link>

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#065f46] text-white">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{t.auth.title}</h1>
            <p className="text-xs text-slate-500">
              {isSupabaseAuth ? t.auth.supabaseModeBadge : t.auth.demoModeBadge}
            </p>
          </div>
        </div>

        {isSupabaseAuth ? (
          <>
            <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                  mode === 'signin'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.auth.signInTab}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                  mode === 'signup'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.auth.signUpTab}
              </button>
            </div>

            <form onSubmit={handleSupabaseSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.auth.emailLabel}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-emerald-200"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.auth.passwordLabel}
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-emerald-200"
                />
              </div>

              {errorMsg && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {infoMsg && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
                  <span>{infoMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#065f46] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#059669] disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : mode === 'signin' ? (
                  <LogIn className="h-4 w-4" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                <span>
                  {mode === 'signin' ? t.auth.signInBtn : t.auth.signUpBtn}
                </span>
              </button>
            </form>
          </>
        ) : (
          <div className="mt-5">
            <p className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs leading-relaxed text-emerald-950">
              {t.auth.demoNotice}
            </p>

            <div className="mt-4 space-y-2.5">
              {[
                {
                  key: 'candidate',
                  label: t.nav.candidate,
                  desc: 'Task Brief, Workspace, Live Viva & Proof Card',
                  Icon: Code2,
                },
                {
                  key: 'reviewer',
                  label: t.nav.reviewer,
                  desc: 'Telemetry Audit, Redacted Transcripts & Flag Controls',
                  Icon: ClipboardCheck,
                },
                {
                  key: 'recruiter',
                  label: t.nav.recruiter,
                  desc: 'Blind Shortlist, Demo Comparison & Reveal Gate',
                  Icon: Users,
                },
              ].map(({ key, label, desc, Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleDemoLogin(key)}
                  className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-left transition-all hover:border-[#059669] hover:bg-emerald-50/50"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#065f46] ring-1 ring-slate-200">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <span className="block text-sm font-bold text-slate-900">
                      {t.auth.continueAs} {label}
                    </span>
                    <span className="block text-xs text-slate-500">{desc}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
