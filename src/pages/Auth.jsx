import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Code2,
  ClipboardCheck,
  Users,
  Lock,
  ShieldCheck,
  EyeOff,
  CheckCircle2,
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
    label: 'Reviewer',
    shortDesc: 'Audit telemetry flags and redacted viva transcripts fairly',
    Icon: ClipboardCheck,
    redirect: '/reviewer/console',
    perks: [
      'Inspect edit-cadence & paste burst metadata without raw webcam feeds',
      'Read transcripts with automatic name, hometown & college redaction',
      'Human-in-the-loop Clear / Uphold / Verify controls on every flag',
    ],
  },
  {
    id: 'recruiter',
    label: 'Recruiter',
    shortDesc: 'Shortlist purely on verified skill before unlocking identities',
    Icon: Users,
    redirect: '/recruiter/dashboard',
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
  const navigate = useNavigate();
  const { signUp, signIn, session } = useAuth();
  const { lang, setLang } = useI18n();

  const initialRoleParam = searchParams.get('role');
  const initialModeParam = searchParams.get('mode');

  const [mode, setMode] = useState(
    initialModeParam === 'signin' || initialModeParam === 'signup' ? initialModeParam : defaultMode
  );
  const [role, setRole] = useState(ROLES.some((r) => r.id === initialRoleParam) ? initialRoleParam : 'candidate');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [college, setCollege] = useState('');
  const [organization, setOrganization] = useState('');
  const [specialty, setSpecialty] = useState(SPECIALTIES[0]);
  const [agreed, setAgreed] = useState(true);
  const [error, setError] = useState('');

  const activeRole = useMemo(() => ROLES.find((r) => r.id === role) || ROLES[0], [role]);
  const previewBlindId = useMemo(() => generateBlindId(email || fullName || 'beyondcampus'), [email, fullName]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !email.includes('@')) { setError('Enter a valid email address.'); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    if (mode === 'signup' && !agreed) { setError('Confirm the blind evaluation pledge to continue.'); return; }

    if (mode === 'signup') {
      signUp({ role, email: email.trim(), fullName: fullName.trim(), college: college.trim(), organization: organization.trim(), specialty });
    } else {
      signIn({ role, email: email.trim() });
    }
    navigate(activeRole.redirect);
  };

  const inputClass =
    'lg-input mt-1.5 h-10 w-full rounded-lg px-3.5 text-sm text-[#000000] placeholder:text-[#696969] focus:outline-none focus:ring-2 focus:ring-[#575757] dark:text-[#e4e4e4] dark:placeholder:text-[#696969]';

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <section className="bc-dash-card bc-enter rounded-2xl p-6 sm:p-8 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <BrandLogo size="sm" showDivider />
            <div role="tablist" aria-label="Authentication mode" className="lg-group inline-flex h-8 items-center p-0.5">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => { setMode('signup'); setError(''); }}
                className={`h-full rounded-full px-3.5 text-xs font-semibold transition-colors ${
                  mode === 'signup' ? 'bg-[#000000] text-[#e4e4e4] dark:bg-[#e4e4e4] dark:text-[#000000]' : 'text-[#575757] hover:text-[#000000] dark:text-[#8f8f8f] dark:hover:text-[#e4e4e4]'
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
                  mode === 'signin' ? 'bg-[#000000] text-[#e4e4e4] dark:bg-[#e4e4e4] dark:text-[#000000]' : 'text-[#575757] hover:text-[#000000] dark:text-[#8f8f8f] dark:hover:text-[#e4e4e4]'
                }`}
              >
                Sign in
              </button>
            </div>
          </div>

          <h1 className="font-display mt-6 text-2xl font-semibold tracking-[-0.025em] text-[#000000] sm:text-3xl dark:text-[#e4e4e4]">
            {mode === 'signup' ? `Create ${activeRole.label} account` : `Sign in as ${activeRole.label}`}
          </h1>
          <p className="font-serif-note mt-1.5 text-[15px] text-[#464646] dark:text-[#8f8f8f]">{activeRole.shortDesc}.</p>

          <div className="mt-6">
            <p className="text-xs font-medium text-[#575757] dark:text-[#7a7a7a]">Select your role</p>
            <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {ROLES.map(({ id, label, Icon }) => {
                const selected = role === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setRole(id)}
                    aria-pressed={selected}
                    className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors ${
                      selected
                        ? 'border-[#000000] bg-[#d6d6d6]/70 dark:border-[#e4e4e4] dark:bg-[#232323]'
                        : 'border-[#bcbcbc] bg-[#f4f4f4] hover:border-[#7a7a7a] dark:border-[#232323] dark:bg-[#0b0b0b] dark:hover:border-[#464646]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <Icon className={`h-4 w-4 ${selected ? 'text-[#000000] dark:text-[#e4e4e4]' : 'text-[#575757] dark:text-[#7a7a7a]'}`} strokeWidth={1.6} aria-hidden="true" />
                      {selected && <span className="h-2 w-2 rounded-full bg-[#000000] dark:bg-[#e4e4e4]" aria-hidden="true" />}
                    </div>
                    <span className="font-display mt-2.5 text-sm font-semibold text-[#000000] dark:text-[#e4e4e4]">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-[#343434] dark:text-[#a7a7a7]">
                  Full name {role === 'candidate' && <span className="font-mono-tabular text-[11px] text-[#575757] dark:text-[#7a7a7a]">(vaulted · hidden in blind review)</span>}
                </label>
                <input id="auth-name" type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder={role === 'candidate' ? 'Ananya Deshmukh' : role === 'reviewer' ? 'Priya Kulkarni' : 'Rohan Mehta'} className={inputClass} />
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-[#343434] dark:text-[#a7a7a7]">Email address</label>
                <input id="auth-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={role === 'recruiter' ? 'team@company.com' : 'you@domain.com'} className={inputClass} />
              </div>
              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-[#343434] dark:text-[#a7a7a7]">Password</label>
                <input id="auth-password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min. 6 characters" className={inputClass} />
              </div>
            </div>

            {mode === 'signup' && role === 'candidate' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="auth-college" className="block text-xs font-medium text-[#343434] dark:text-[#a7a7a7]">College (optional · redacted)</label>
                  <input id="auth-college" type="text" value={college} onChange={(e) => setCollege(e.target.value)} placeholder="Sealed until Reveal Gate" className={inputClass} />
                </div>
                <div>
                  <label htmlFor="auth-lang" className="block text-xs font-medium text-[#343434] dark:text-[#a7a7a7]">Assessment language</label>
                  <select id="auth-lang" value={lang} onChange={(e) => setLang(e.target.value)} className={inputClass}>
                    <option value="en">English (EN)</option>
                    <option value="hi">हिन्दी (HI)</option>
                  </select>
                </div>
              </div>
            )}

            {mode === 'signup' && role === 'reviewer' && (
              <div>
                <label htmlFor="auth-specialty" className="block text-xs font-medium text-[#343434] dark:text-[#a7a7a7]">Primary review track</label>
                <select id="auth-specialty" value={specialty} onChange={(e) => setSpecialty(e.target.value)} className={inputClass}>
                  {SPECIALTIES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            )}

            {mode === 'signup' && role === 'recruiter' && (
              <div>
                <label htmlFor="auth-org" className="block text-xs font-medium text-[#343434] dark:text-[#a7a7a7]">Organization / hiring team</label>
                <input id="auth-org" type="text" value={organization} onChange={(e) => setOrganization(e.target.value)} placeholder="Acme Engineering" className={inputClass} />
              </div>
            )}

            {mode === 'signup' && (
              <label className="lg-well flex cursor-pointer items-start gap-2.5 rounded-lg p-3 text-xs text-[#343434] dark:text-[#a7a7a7]">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-3.5 w-3.5 accent-[#000000] dark:accent-[#e4e4e4]" />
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
              <p role="alert" className="rounded-lg border border-dashed border-[#343434] bg-[#d6d6d6] px-3 py-2 text-xs font-medium text-[#000000] dark:border-[#8f8f8f] dark:bg-[#1d1d1d] dark:text-[#e4e4e4]">
                {error}
              </p>
            )}

            <button type="submit" className="lg-pill-primary inline-flex h-10 w-full items-center justify-center gap-2 px-5 text-sm font-semibold">
              <span>{mode === 'signup' ? `Create ${activeRole.label} account` : `Continue as ${activeRole.label}`}</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </form>

          <p className="mt-4 text-center text-[11px] text-[#575757] dark:text-[#7a7a7a]">Local demo session only — stored in your browser via localStorage.</p>
        </section>

        <aside className="space-y-4 lg:col-span-5">
          <div className="bc-dash-card bc-enter bc-delay-1 rounded-2xl p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tabular text-[11px] text-[#575757] dark:text-[#7a7a7a]">{role === 'candidate' ? 'Identity preview' : 'Workspace access'}</span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#000000] bg-[#000000] px-2.5 py-0.5 text-[11px] font-medium text-[#e4e4e4] dark:border-[#e4e4e4] dark:bg-[#e4e4e4] dark:text-[#000000]">
                {activeRole.label}
              </span>
            </div>

            {role === 'candidate' ? (
              <div className="lg-well mt-4 rounded-xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">Public blind ID</span>
                    <span className="font-mono-tabular mt-0.5 block text-xl font-semibold text-[#000000] dark:text-[#e4e4e4]">{previewBlindId}</span>
                  </div>
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#a5a5a5] bg-[#ffffff] text-[#000000] dark:border-[#343434] dark:bg-[#1d1d1d] dark:text-[#e4e4e4]">
                    <EyeOff className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2 border-t border-[#bcbcbc] pt-3 text-xs text-[#464646] dark:border-[#232323] dark:text-[#8f8f8f]">
                  <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  <span>Name &amp; college sealed inside Reveal Gate vault</span>
                </div>
              </div>
            ) : (
              <div className="lg-well mt-4 rounded-xl p-4">
                <p className="font-display text-lg font-semibold text-[#000000] dark:text-[#e4e4e4]">{role === 'reviewer' ? 'Reviewer Console' : 'Recruiter Portal'}</p>
                <p className="mt-1 font-mono-tabular text-xs text-[#575757] dark:text-[#7a7a7a]">Route: {activeRole.redirect}</p>
              </div>
            )}

            <ul className="mt-5 space-y-3">
              {activeRole.perks.map((perk) => (
                <li key={perk} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#343434] dark:text-[#a7a7a7]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#000000] dark:text-[#e4e4e4]" strokeWidth={1.6} aria-hidden="true" />
                  <span>{perk}</span>
                </li>
              ))}
            </ul>

            <div className="mt-5 flex items-center gap-2 border-t border-[#bcbcbc] pt-4 text-xs text-[#575757] dark:border-[#232323] dark:text-[#7a7a7a]">
              <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              <span>Zero webcam surveillance · JWS-signed proof cards</span>
            </div>
          </div>

          {session && (
            <div className="bc-dash-card rounded-xl p-4 text-xs">
              <p className="text-[#464646] dark:text-[#8f8f8f]">
                Active demo session: <span className="font-mono-tabular font-semibold text-[#000000] dark:text-[#e4e4e4]">{session.id}</span> ({session.role})
              </p>
              <Link to={ROLES.find((r) => r.id === session.role)?.redirect || '/candidate/task'} className="mt-2 inline-flex items-center gap-1 font-medium text-[#000000] hover:underline dark:text-[#e4e4e4]">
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
