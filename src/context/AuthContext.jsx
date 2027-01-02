import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { supabase } from '../services/supabaseClient';
import { ENV, isSupabaseConfigured } from '../services/env';
import {
  clearStoredProfile,
  computeProfileCompletion,
  readStoredProfile,
  writeStoredProfile,
} from '../services/profileStorage';

const AuthContext = createContext(null);
const SESSION_KEY = 'bc_demo_session';
const OFFLINE_KEY = 'bc_offline_candidate_v1';
function offlineCandidate() {
  if (typeof navigator === 'undefined' || navigator.onLine) return null;
  try {
    const cached = JSON.parse(localStorage.getItem(OFFLINE_KEY) || 'null');
    return cached?.role === 'candidate' && cached.userId ? { ...cached, offlineOnly: true, accessToken: null } : null;
  } catch { return null; }
}
function clearOfflineCandidate() { try { localStorage.removeItem(OFFLINE_KEY); } catch {} }
const VALID_ROLES = new Set(['candidate', 'reviewer', 'recruiter', 'admin']);

function normalizeRole(role) {
  if (role === 'admin') return 'reviewer';
  return VALID_ROLES.has(role) ? role : 'candidate';
}

function readStoredSession() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function generateBlindId(seed = '') {
  let hash = 104;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash + seed.charCodeAt(i) * (i + 3)) % 890;
  }
  const num = 104 + (hash % 890);
  return `BC-${num}`;
}

export function AuthProvider({ children }) {
  const useSupabase = Boolean(supabase && isSupabaseConfigured && ENV.authMode !== 'demo');

  const requiresSupabase = ENV.authMode === 'supabase';
  const [session, setSession] = useState(() => useSupabase ? offlineCandidate() : requiresSupabase ? null : readStoredSession());
  const [loading, setLoading] = useState(useSupabase);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [mfaState, setMfaState] = useState({
    currentLevel: 'aal1',
    nextLevel: 'aal1',
    factors: [],
    loading: false,
  });
  const [profile, setProfile] = useState(() =>
    readStoredProfile(useSupabase ? offlineCandidate() : requiresSupabase ? null : readStoredSession())
  );

  useEffect(() => {
    setProfile(readStoredProfile(session));
  }, [session?.userId, session?.email, session?.id, session?.role]);

  const updateProfile = useCallback(
    async (patch) => {
      if (!session) return { profile: null, error: new Error('Sign in required.') };
      const current = readStoredProfile(session);
      const next = writeStoredProfile(session, {
        ...current,
        ...patch,
        links: {
          ...current.links,
          ...(patch.links || {}),
        },
        notifications: {
          ...current.notifications,
          ...(patch.notifications || {}),
        },
      });
      setProfile(next);
      setSession((prev) => {
        if (!prev) return prev;
        const updatedSession = {
          ...prev,
          fullName: next.fullName || prev.fullName,
          college: next.college !== undefined ? next.college : prev.college,
          organization: next.organization !== undefined ? next.organization : prev.organization,
          specialty: next.specialty !== undefined ? next.specialty : prev.specialty,
        };
        if (updatedSession.isDemo) {
          try {
            window.localStorage.setItem(SESSION_KEY, JSON.stringify(updatedSession));
            if (updatedSession.role === 'candidate' && updatedSession.email) {
              const demoProfileKey = 'bc_demo_profile_v2:' + updatedSession.email.trim().toLowerCase();
              window.localStorage.setItem(
                demoProfileKey,
                JSON.stringify({ fullName: updatedSession.fullName, college: updatedSession.college })
              );
            }
          } catch {
            // Ignore storage restrictions
          }
        }
        return updatedSession;
      });
      if (useSupabase && supabase && session.userId && patch.fullName) {
        await supabase.auth
          .updateUser({
            data: {
              full_name: next.fullName,
              college: next.college || '',
            },
          })
          .catch(() => {});
      }
      return { profile: next, error: null };
    },
    [session, useSupabase]
  );

  const resetProfile = useCallback(() => {
    if (!session) return null;
    clearStoredProfile(session);
    const fresh = readStoredProfile(session);
    setProfile(fresh);
    return fresh;
  }, [session]);

  const profileCompletion = useMemo(
    () => computeProfileCompletion(profile, session?.role || 'candidate'),
    [profile, session?.role]
  );

  const refreshMfaState = useCallback(async (accessToken) => {
    if (!useSupabase || !supabase || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      const empty = { currentLevel: 'aal1', nextLevel: 'aal1', factors: [], loading: false };
      setMfaState(empty);
      return empty;
    }
    try {
      const [aalRes, factorsRes] = await Promise.all([
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(accessToken),
        supabase.auth.mfa.listFactors(),
      ]);
      const verifiedFactors = (factorsRes?.data?.totp || factorsRes?.data?.all || []).filter(
        (f) => f.factor_type === 'totp' && f.status === 'verified'
      );
      const nextMfa = {
        currentLevel: aalRes?.data?.currentLevel || 'aal1',
        nextLevel: aalRes?.data?.nextLevel || (verifiedFactors.length > 0 ? 'aal2' : 'aal1'),
        factors: verifiedFactors,
        loading: false,
      };
      setMfaState(nextMfa);
      return nextMfa;
    } catch {
      const fallback = { currentLevel: 'aal1', nextLevel: 'aal1', factors: [], loading: false };
      setMfaState(fallback);
      return fallback;
    }
  }, [useSupabase]);

  const hydrateSupabaseSession = useCallback(async (sbSession) => {
    if (!supabase || !sbSession?.user) {
      // Preserve explicit local demo session if user switched to Demo Mode
      setSession(offlineCandidate());
      setMfaState({ currentLevel: 'aal1', nextLevel: 'aal1', factors: [], loading: false });
      if (navigator.onLine) clearOfflineCandidate();
      setLoading(false);
      return null;
    }

    const authUser = sbSession.user;
    // Profiles is the server-side role source of truth. Do not fall back to stale app metadata.
    let resolvedRole;
    try {
      const { data: profile, error } = await supabase
        .from('profiles').select('role').eq('id', authUser.id).maybeSingle();
      if (error || !profile || !['candidate','recruiter','reviewer'].includes(profile.role)) throw new Error('Role unavailable');
      resolvedRole = profile.role;
    } catch {
      const cached = offlineCandidate();
      const fallback = cached?.userId === authUser.id ? cached : null;
      setSession(fallback);
      setMfaState({ currentLevel: 'aal1', nextLevel: 'aal1', factors: [], loading: false });
      setLoading(false);
      if (navigator.onLine) clearOfflineCandidate();
      return fallback;
    }

    const mfaInfo = await refreshMfaState(sbSession.access_token);

    const displayId =
      resolvedRole === 'candidate'
        ? 'BC-' + Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(authUser.id)))).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 24).toUpperCase()
        : resolvedRole === 'reviewer'
        ? 'REV-01'
        : 'REC-01';

    const nextSession = {
      id: displayId,
      userId: authUser.id,
      role: resolvedRole,
      email: authUser.email || '',
      fullName: authUser.user_metadata?.full_name || 'Verified User',
      college: authUser.user_metadata?.college || '',
      accessToken: sbSession.access_token || null,
      isDemo: false,
      aal: mfaInfo.currentLevel,
      nextAal: mfaInfo.nextLevel,
      mfaFactors: mfaInfo.factors,
      createdAt: authUser.created_at || new Date().toISOString(),
    };
    if (resolvedRole === 'candidate') {
      try { localStorage.setItem(OFFLINE_KEY, JSON.stringify({ id: displayId, userId: authUser.id, role: 'candidate', isDemo: false })); } catch {}
    } else { clearOfflineCandidate(); }
    setSession(nextSession);
    setLoading(false);
    return nextSession;
  }, [refreshMfaState]);

  useEffect(() => {
    if (!useSupabase || !supabase) {
      setLoading(false);
      return undefined;
    }

    let active = true;
    const refresh = async () => {
      if (!navigator.onLine) { if (active) { setSession(offlineCandidate()); setLoading(false); } return; }
      try {
        if (typeof supabase.auth.getClaims === 'function') {
          const { data: claimsData } = await supabase.auth.getClaims();
          if (!claimsData?.claims) {
            if (active) await hydrateSupabaseSession(null);
            return;
          }
        }
        const { data } = await supabase.auth.getSession();
        if (active) await hydrateSupabaseSession(data?.session || null);
      } catch {
        if (active) await hydrateSupabaseSession(null);
      }
    };
    refresh();
    window.addEventListener('online', refresh);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecovery(true);
      }
      hydrateSupabaseSession(nextSession);
    });

    return () => {
      active = false;
      window.removeEventListener('online', refresh);
      subscription.unsubscribe();
    };
  }, [useSupabase, hydrateSupabaseSession]);

  useEffect(() => {
    try {
      if (session?.isDemo) {
        window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } else if (!session) {
        window.localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, [session]);

  const signInDemo = useCallback(({ role, email, fullName, college, organization, specialty }) => {
    if (requiresSupabase) return { session: null, error: { message: 'Supabase authentication is required. Configure the live connection.' } };
    const demoProfileKey = 'bc_demo_profile_v2:' + (email || '').trim().toLowerCase();
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(demoProfileKey) || '{}'); } catch {}
    const normalizedRole = normalizeRole(role);
    const displayId =
      normalizedRole === 'candidate'
        ? !ENV.useMockApi && !useSupabase
          ? 'BC-104'
          : email
          ? generateBlindId(email)
          : 'BC-104'
        : normalizedRole === 'reviewer'
        ? 'REV-07'
        : 'REC-01';

    const next = {
      id: displayId,
      role: normalizedRole,
      email: email || `${normalizedRole}@beyondcampus.demo`,
      fullName:
        fullName || (normalizedRole === 'candidate' && saved.fullName) ||
        (normalizedRole === 'candidate'
          ? 'Demo Candidate'
          : normalizedRole === 'reviewer'
          ? 'Demo Reviewer'
          : 'Demo Recruiter'),
      college: college || (normalizedRole === 'candidate' && saved.college) || '',
      organization: organization || '',
      specialty: specialty || '',
      isDemo: true,
      createdAt: new Date().toISOString(),
    };
    if (normalizedRole === 'candidate' && email) {
      try { localStorage.setItem(demoProfileKey, JSON.stringify({ fullName: next.fullName, college: next.college })); } catch {}
    }
    setSession(next);
    return { session: next, error: null, requiresConfirmation: false };
  }, [useSupabase, requiresSupabase]);

  const signUp = useCallback(
    async (payload) => {
      if (payload.role && payload.role !== 'candidate') {
        return {
          session: null,
          error: {
            message: 'Candidates cannot self-register as Recruiter or Admin. Request provisioning from an admin.',
          },
          requiresConfirmation: false,
        };
      }
      if (!useSupabase || !supabase) return signInDemo(payload);
      const { data, error } = await supabase.auth.signUp({
        email: payload.email,
        password: payload.password,
        options: {
          data: {
            full_name: payload.fullName || '',
            college: payload.college || '',
          },
        },
      });
      if (error) {
        return { session: null, error, requiresConfirmation: false };
      }
      if (!data?.session) {
        return { session: null, error: null, requiresConfirmation: true };
      }
      const hydrated = await hydrateSupabaseSession(data.session);
      return hydrated ? { session: data.session, error: null, requiresConfirmation: false } : { session: null, error: { message: 'Could not verify account role. Try signing in again.' }, requiresConfirmation: false };
    },
    [useSupabase, signInDemo, hydrateSupabaseSession]
  );

  const signIn = useCallback(
    async ({ role, email, password }) => {
      if (!useSupabase || !supabase) {
        return signInDemo({ role, email });
      }
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        return { session: null, error };
      }
      if (data?.session) {
        const hydrated = await hydrateSupabaseSession(data.session);
        if (!hydrated) {
          await supabase.auth.signOut().catch(() => {});
          setSession(null);
          return {
            session: null,
            error: {
              message: 'Could not verify account role from profiles. Contact an admin.',
            },
          };
        }
        const requested = role ? normalizeRole(role) : null;
        if (requested && hydrated.role === 'candidate' && requested !== 'candidate') {
          await supabase.auth.signOut().catch(() => {});
          setSession(null);
          return {
            session: null,
            error: {
              message: 'This account is registered as Candidate and cannot access Recruiter or Admin.',
            },
          };
        }
        const mfaRequired = hydrated.aal === 'aal1' && hydrated.nextAal === 'aal2';
        return {
          session: data.session,
          role: hydrated.role,
          mfaRequired,
          factors: hydrated.mfaFactors || [],
          error: null,
        };
      }
      return { session: data?.session || null, role: normalizeRole(role), mfaRequired: false, factors: [], error: null };
    },
    [useSupabase, signInDemo, hydrateSupabaseSession]
  );

  const enrollTotp = useCallback(async (friendlyName = 'Authenticator App') => {
    if (!useSupabase || !supabase) {
      return { data: null, error: { message: 'Multi-factor authentication requires live Supabase authentication.' } };
    }
    try {
      const existing = await supabase.auth.mfa.listFactors();
      const stale = (existing?.data?.all || []).filter(
        (f) => f.factor_type === 'totp' && f.status === 'unverified'
      );
      for (const f of stale) {
        await supabase.auth.mfa.unenroll({ factorId: f.id }).catch(() => {});
      }
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: (friendlyName || 'Authenticator App').slice(0, 48),
      });
      if (error || !data) return { data: null, error: error || { message: 'Could not start 2FA enrollment.' } };
      const rawQr = data.totp?.qr_code || '';
      const qrCode = rawQr.startsWith('data:image/')
        ? rawQr
        : rawQr
        ? `data:image/svg+xml;utf8,${encodeURIComponent(rawQr)}`
        : '';
      return {
        data: {
          factorId: data.id,
          qrCode,
          secret: data.totp?.secret || '',
          uri: data.totp?.uri || '',
        },
        error: null,
      };
    } catch (err) {
      return { data: null, error: { message: err?.message || 'Could not initialize 2FA setup.' } };
    }
  }, [useSupabase]);

  const verifyTotp = useCallback(async ({ factorId, code }) => {
    if (!useSupabase || !supabase) {
      return { data: null, error: { message: 'Multi-factor authentication requires live Supabase authentication.' } };
    }
    const cleanCode = String(code || '').replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      return { data: null, error: { message: 'Enter the 6-digit code from your authenticator app.' } };
    }
    const { data, error } = await supabase.auth.mfa.challengeAndVerify({
      factorId,
      code: cleanCode,
    });
    if (error) {
      return { data: null, error };
    }
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData?.session) {
      await hydrateSupabaseSession(sessionData.session);
    } else {
      await refreshMfaState();
    }
    return { data, error: null };
  }, [useSupabase, hydrateSupabaseSession, refreshMfaState]);

  const unenrollTotp = useCallback(async (factorId) => {
    if (!useSupabase || !supabase) {
      return { data: null, error: { message: 'Multi-factor authentication requires live Supabase authentication.' } };
    }
    const { data, error } = await supabase.auth.mfa.unenroll({ factorId });
    if (error) {
      return { data: null, error };
    }
    await supabase.auth.refreshSession().catch(() => {});
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData?.session) {
      await hydrateSupabaseSession(sessionData.session);
    } else {
      await refreshMfaState();
    }
    return { data, error: null };
  }, [useSupabase, hydrateSupabaseSession, refreshMfaState]);

  const requestPasswordReset = useCallback(async (email) => {
    const cleanEmail = String(email || '').trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { error: { message: 'Enter a valid email address.' } };
    }
    if (!useSupabase || !supabase) {
      return { error: { message: 'Password reset requires live authentication.' } };
    }
    const redirectTo =
      typeof window !== 'undefined' ? `${window.location.origin}/login?mode=recovery` : undefined;
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, { redirectTo });
    return { error: error || null };
  }, [useSupabase]);

  const completePasswordReset = useCallback(async (newPassword) => {
    if (!newPassword || String(newPassword).length < 6) {
      return { error: { message: 'Password must be at least 6 characters.' } };
    }
    if (!useSupabase || !supabase) {
      return { error: { message: 'Password reset requires live authentication.' } };
    }
    const { data, error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { error };
    setPasswordRecovery(false);
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData?.session) {
      await hydrateSupabaseSession(sessionData.session);
    }
    return { data, error: null };
  }, [useSupabase, hydrateSupabaseSession]);

  const signOut = useCallback(async () => {
    clearOfflineCandidate();
    if (useSupabase && supabase) {
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
    }
    try {
      window.localStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
    setPasswordRecovery(false);
    setMfaState({ currentLevel: 'aal1', nextLevel: 'aal1', factors: [], loading: false });
    setSession(null);
  }, [useSupabase]);

  const mfaChallengeRequired = Boolean(
    useSupabase && session && !session.offlineOnly && mfaState.currentLevel === 'aal1' && mfaState.nextLevel === 'aal2'
  );

  const value = useMemo(
    () => ({
      session,
      profile,
      profileCompletion,
      role: session?.role || 'candidate',
      loading,
      isAuthenticated: Boolean(session),
      isSupabaseAuth: useSupabase || requiresSupabase,
      mfa: mfaState,
      mfaChallengeRequired,
      passwordRecovery,
      signUp,
      signIn,
      signInDemo,
      requestPasswordReset,
      completePasswordReset,
      signOut,
      enrollTotp,
      verifyTotp,
      unenrollTotp,
      refreshMfaState,
      updateProfile,
      resetProfile,
    }),
    [session, profile, profileCompletion, loading, useSupabase, requiresSupabase, mfaState, mfaChallengeRequired, passwordRecovery, signUp, signIn, signInDemo, requestPasswordReset, completePasswordReset, signOut, enrollTotp, verifyTotp, unenrollTotp, refreshMfaState, updateProfile, resetProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}
