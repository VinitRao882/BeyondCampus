import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Code2,
  ClipboardCheck,
  Users,
  Lock,
  ShieldCheck,
  EyeOff,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { generateBlindId, useAuth } from '../context/AuthContext';
import { useI18n } from '../hooks/useI18n';
import BrandLogo from '../components/BrandLogo';

const ROLES = [
  {
    id: 'candidate',
    label: 'Candidate',
    shortDesc: 'Solve practical tasks and earn a blind Skill Proof Card',
    Icon: Code2,
    redirect: '/candidate/task',
    perks: [
      'Assigned an anonymous BC-XXX ID before any human sees your work',
      'Offline-resilient 3G/4G code workspace with IndexedDB auto-save',
      'Real name & college stay sealed inside the Reveal Gate vault',
    ],
  },
  {
    id: 'reviewer',
    label: 'Admin / Reviewer',
    shortDesc: 'Audit telemetry flags, redacted viva transcripts, and platform integrity',
    Icon: ClipboardCheck,
    redirect: '/reviewer/console',
    loginOnly: true,
    perks: [
      'Inspect edit-cadence & paste burst metadata without raw webcam feeds',
      'Read transcripts with automatic name, hometown & college redaction',
      'Administer Clear / Uphold / Verify decisions across every flag',
    ],
  },
  {
    id: 'recruiter',
    label: 'Recruiter',
    shortDesc: 'Shortlist purely on verified skill before unlocking identities',
    Icon: Users,
    redirect: '/recruiter/dashboard',
    loginOnly: true,
    perks: [
      'Compare Blind Shortlist rankings directly against Résumé Baseline',
      'Verify tamper-evident JWS (SHA-256) Skill Proof Cards instantly',
      'Reveal Gate enforces score lock before college tier exposure',
    ],
  },
];

const SPECIALTIES = ['Python / FastAPI', 'Frontend / React', 'Data / SQL', 'Systems / Go'];

export default function Auth({ defaultMode = 'signup' }) {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { signUp, signIn, signInDemo, isSupabaseAuth, session } = useAuth();
  const { lang, setLang } = useI18n();

  const initialRoleParam = searchParams.get('role');
  const initialModeParam = searchParams.get('mode');
  const fromPath = location.state?.from?.pathname;

  const [mode, setMode] = useState(
    initialModeParam === 'signin' || initialModeParam === 'signup' ? initialModeParam : defaultMode
  );
  const initialRoleAllowed =
    ROLES.some((r) => r.id === initialRoleParam) &&
    !((initialModeParam === 'signup' || (!initialModeParam && defaultMode === 'signup')) &&
      ROLES.find((r) => r.id === initialRoleParam)?.loginOnly);
  const [role, setRole] = useState(initialRoleAllowed ? initialRoleParam : 'candidate');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [college, setCollege] = useState('');
  const [organization, setOrganization] = useState('');
  const [specialty, setSpecialty] = useState(SPECIALTIES[0]);
  const [agreed, setAgreed] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const activeRole = useMemo(() => ROLES.find((r) => r.id === role) || ROLES[0], [role]);
  const previewBlindId = useMemo(() => generateBlindId(email || fullName || 'beyondcampus'), [email, fullName]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setInfo('');
    if (!email.trim() || !email.includes('@')) { setError('Enter a valid email address.'); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    if (mode === 'signup' && !agreed) { setError('Confirm the blind evaluation pledge to continue.'); return; }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const res = await signUp({ role, email: email.trim(), password, fullName: fullName.trim(), college: college.trim(), organization: organization.trim(), specialty });
        if (res?.error) { setError(res.error.message); return; }
        if (res?.requiresConfirmation) {
          setInfo('Check your inbox to verify your email, then sign in above.');
          return;
        }
      } else {
        const res = await signIn({ role, email: email.trim(), password });
        if (res?.error) { setError(res.error.message); return; }
      }
      navigate(fromPath || activeRole.redirect, { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoQuick = (demoRole) => {
    signInDemo({ role: demoRole });
    const target = ROLES.find((r) => r.id === demoRole)?.redirect || '/';
    navigate(fromPath || target, { replace: true });
  };

  const inputClass =
    'lg-input mt-1.5 h-10 w-full rounded-lg px-3.5 text-sm text-[#252422] placeholder:text-[#928c84] focus:border-[#eb5e28] focus:outline-none focus:ring-2 focus:ring-[#eb5e28]/25 dark:text-[#fffcf2] dark:placeholder:text-[#807d76] dark:focus:border-[#ef7f53]';

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <section className="bc-enter overflow-hidden rounded-2xl border border-[#e0dcd4] bg-gradient-to-b from-[#fffefc] to-[#fffcf2] shadow-[0_14px_38px_-18px_rgba(37,36,34,0.12)] lg:col-span-7 dark:border-[#403d39] dark:from-[#252422] dark:to-[#1e1d1b] dark:shadow-[0_18px_42px_-20px_rgba(7,7,7,0.85)]">
          <div aria-hidden="true" className="h-[3px] w-full bg-gradient-to-r from-[#eb5e28] via-[#ef7f53] to-[#f7bfa9]" />
          <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <BrandLogo size="sm" showDivider />
            <div role="tablist" aria-label="Authentication mode" className="lg-group inline-flex h-8 items-center p-0.5">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => {
                  setMode('signup');
                  if (ROLES.find((r) => r.id === role)?.loginOnly) setRole('candidate');
                  setError('');
                }}
                className={`h-full rounded-full px-3.5 text-xs font-semibold transition-colors ${
                  mode === 'signup' ? 'bg-[#eb5e28] text-[#fffcf2]' : 'text-[#6a655e] hover:text-[#252422] dark:text-[#aba8a4] dark:hover:text-[#fffcf2]'
                }`}
              >
                Create account
              </button>
              <span className="lg-divider" aria-hidden="true" />
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                onClick={() => { setMode('signin'); setError(''); }}
                className={`h-full rounded-full px-3.5 text-xs font-semibold transition-colors ${
                  mode === 'signin' ? 'bg-[#eb5e28] text-[#fffcf2]' : 'text-[#6a655e] hover:text-[#252422] dark:text-[#aba8a4] dark:hover:text-[#fffcf2]'
                }`}
              >
                Sign in
              </button>
            </div>
          </div>

          <h1 className="font-display mt-6 text-2xl font-semibold tracking-[-0.025em] text-[#252422] sm:text-3xl dark:text-[#fffcf2]">
            {mode === 'signup' ? `Create ${activeRole.label} account` : `Sign in as ${activeRole.label}`}
          </h1>
          <p className="font-serif-note mt-1.5 text-[15px] text-[#6a655e] dark:text-[#b6b2ad]">{activeRole.shortDesc}.</p>

          <div className="mt-6">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#6a655e] dark:text-[#928c84]">Select your role</p>
              {mode === 'signup' && (
                <span className="text-[11px] text-[#6a655e] dark:text-[#928c84]">Candidate signup only · Recruiter &amp; Admin use Sign in</span>
              )}
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {ROLES.map(({ id, label, Icon, loginOnly }) => {
                const selected = role === id;
                const disabledInSignup = mode === 'signup' && loginOnly;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={disabledInSignup}
                    onClick={() => setRole(id)}
                    aria-pressed={selected}
                    className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                      selected
                        ? 'border-[#eb5e28] bg-[#fbdfd4]/55 dark:border-[#eb5e28] dark:bg-[#321205]/70'
                        : 'border-[#e0dcd4] bg-[#fffefc] hover:border-[#ccc5b9] hover:bg-[#f5f3f1] dark:border-[#34312e] dark:bg-[#161615] dark:hover:border-[#6a655e]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <Icon className={`h-4 w-4 ${selected ? 'text-[#eb5e28] dark:text-[#ef7f53]' : 'text-[#6a655e] dark:text-[#928c84]'}`} strokeWidth={1.6} aria-hidden="true" />
                      {selected && <span className="h-2 w-2 rounded-full bg-[#eb5e28] dark:bg-[#ef7f53]" aria-hidden="true" />}
                    </div>
                    <span className="font-display mt-2.5 text-sm font-semibold text-[#252422] dark:text-[#fffcf2]">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">
                  Full name {role === 'candidate' && <span className="font-mono-tabular text-[11px] text-[#6a655e] dark:text-[#928c84]">(vaulted · hidden in blind review)</span>}
                </label>
                <input id="auth-name" type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder={role === 'candidate' ? 'Ananya Deshmukh' : role === 'reviewer' ? 'Priya Kulkarni' : 'Rohan Mehta'} className={inputClass} />
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">Email address</label>
                <input id="auth-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={role === 'recruiter' ? 'team@company.com' : 'you@domain.com'} className={inputClass} />
              </div>
              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">Password</label>
                <input id="auth-password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min. 6 characters" className={inputClass} />
              </div>
            </div>

            {mode === 'signup' && role === 'candidate' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="auth-college" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">College (optional · redacted)</label>
                  <input id="auth-college" type="text" value={college} onChange={(e) => setCollege(e.target.value)} placeholder="Sealed until Reveal Gate" className={inputClass} />
                </div>
                <div>
                  <label htmlFor="auth-lang" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">Assessment language</label>
                  <select id="auth-lang" value={lang} onChange={(e) => setLang(e.target.value)} className={inputClass}>
                    <option value="en">English (EN)</option>
                    <option value="hi">हिन्दी (HI)</option>
                  </select>
                </div>
              </div>
            )}

            {mode === 'signup' && role === 'reviewer' && (
              <div>
                <label htmlFor="auth-specialty" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">Primary review track</label>
                <select id="auth-specialty" value={specialty} onChange={(e) => setSpecialty(e.target.value)} className={inputClass}>
                  {SPECIALTIES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            )}

            {mode === 'signup' && role === 'recruiter' && (
              <div>
                <label htmlFor="auth-org" className="block text-xs font-medium text-[#403d39] dark:text-[#ccc5b9]">Organization / hiring team</label>
                <input id="auth-org" type="text" value={organization} onChange={(e) => setOrganization(e.target.value)} placeholder="Acme Engineering" className={inputClass} />
              </div>
            )}

            {mode === 'signup' && (
              <label className="lg-well flex cursor-pointer items-start gap-2.5 rounded-lg p-3 text-xs text-[#403d39] dark:text-[#ccc5b9]">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-3.5 w-3.5 accent-[#eb5e28]" />
                <span>
                  {role === 'candidate'
                    ? 'I understand my name and college remain hidden behind the Reveal Gate while reviewers judge only my work.'
                    : role === 'reviewer'
                    ? 'I agree to evaluate submissions strictly on technical evidence, telemetry context, and live defense clarity.'
                    : 'I agree to finalize blind shortlist decisions before unlocking candidate identity fields.'}
                </span>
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
              <span>{mode === 'signup' ? `Create ${activeRole.label} account` : `Continue as ${activeRole.label}`}</span>
              {!submitting && <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
            </button>
          </form>

          <div className="mt-5 border-t border-[#e0dcd4] pt-4 dark:border-[#34312e]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6a655e] dark:text-[#928c84]">
              <span>
                {isSupabaseAuth
                  ? 'Live Supabase Auth · Recruiter & Admin accounts are provisioned by admins'
                  : 'Local demo session mode'}
              </span>
              {!isSupabaseAuth && (
                <div className="flex flex-wrap gap-1.5">
                  {ROLES.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => handleDemoQuick(r.id)}
                      className="lg-pill px-2.5 py-1 text-[11px] font-medium"
                    >
                      Demo: {r.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          </div>
        </section>

        <aside className="space-y-4 lg:col-span-5">
          <div className="bc-enter bc-delay-1 rounded-2xl border border-[#e0dcd4] bg-[#f5f3f1] p-6 shadow-[0_8px_28px_-16px_rgba(37,36,34,0.1)] dark:border-[#34312e] dark:bg-[#1e1d1b]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tabular text-[11px] text-[#6a655e] dark:text-[#928c84]">{role === 'candidate' ? 'Identity preview' : 'Workspace access'}</span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f39f7e] bg-[#fbdfd4] px-2.5 py-0.5 text-[11px] font-semibold text-[#97350e] dark:border-[#97350e] dark:bg-[#321205] dark:text-[#f7bfa9]">
                {activeRole.label}
              </span>
            </div>

            {role === 'candidate' ? (
              <div className="mt-4 rounded-xl border border-[#e0dcd4] bg-[#fffefc] p-4 dark:border-[#34312e] dark:bg-[#161615]">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="block text-[11px] text-[#6a655e] dark:text-[#928c84]">Public blind ID</span>
                    <span className="font-mono-tabular mt-0.5 block text-xl font-semibold text-[#252422] dark:text-[#fffcf2]">{previewBlindId}</span>
                  </div>
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#f39f7e] bg-[#fbdfd4]/65 text-[#ca4713] dark:border-[#652309] dark:bg-[#321205] dark:text-[#f39f7e]">
                    <EyeOff className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2 border-t border-[#e0dcd4] pt-3 text-xs text-[#6a655e] dark:border-[#34312e] dark:text-[#b6b2ad]">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[#eb5e28]" strokeWidth={1.5} aria-hidden="true" />
                  <span>Name &amp; college sealed inside Reveal Gate vault</span>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-[#e0dcd4] bg-[#fffefc] p-4 dark:border-[#34312e] dark:bg-[#161615]">
                <p className="font-display text-lg font-semibold text-[#252422] dark:text-[#fffcf2]">{role === 'reviewer' ? 'Reviewer Console' : 'Recruiter Portal'}</p>
                <p className="mt-1 font-mono-tabular text-xs text-[#6a655e] dark:text-[#928c84]">Route: {activeRole.redirect}</p>
              </div>
            )}

            <ul className="mt-5 space-y-3">
              {activeRole.perks.map((perk) => (
                <li key={perk} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#403d39] dark:text-[#ccc5b9]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#eb5e28] dark:text-[#ef7f53]" strokeWidth={1.6} aria-hidden="true" />
                  <span>{perk}</span>
                </li>
              ))}
            </ul>

            <div className="mt-5 flex items-center gap-2 border-t border-[#e0dcd4] pt-4 text-xs text-[#6a655e] dark:border-[#34312e] dark:text-[#928c84]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#eb5e28]" strokeWidth={1.5} aria-hidden="true" />
              <span>Zero webcam surveillance · JWS-signed proof cards</span>
            </div>
          </div>

          {session && (
            <div className="rounded-xl border border-[#e0dcd4] bg-[#fffcf2] p-4 text-xs dark:border-[#403d39] dark:bg-[#1e1d1b]">
              <p className="text-[#403d39] dark:text-[#b6b2ad]">
                Active demo session: <span className="font-mono-tabular font-semibold text-[#252422] dark:text-[#fffcf2]">{session.id}</span> ({session.role})
              </p>
              <Link to={ROLES.find((r) => r.id === session.role)?.redirect || '/candidate/task'} className="mt-2 inline-flex items-center gap-1 font-semibold text-[#eb5e28] hover:underline dark:text-[#ef7f53]">
                <span>Open your workspace</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
