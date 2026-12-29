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

const AuthContext = createContext(null);
const SESSION_KEY = 'bc_demo_session';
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

  const [session, setSession] = useState(readStoredSession);
  const [loading, setLoading] = useState(useSupabase);

  const hydrateSupabaseSession = useCallback(async (sbSession) => {
    if (!supabase || !sbSession?.user) {
      // Preserve explicit local demo session if user switched to Demo Mode
      setSession((prev) => (prev?.isDemo ? prev : null));
      setLoading(false);
      return;
    }

    const authUser = sbSession.user;
    // Never read role from user_metadata (user-editable). Use app_metadata or RLS-protected profiles.
    let resolvedRole = normalizeRole(authUser.app_metadata?.role);
    let anonymousCode = null;

    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, anonymous_code')
        .eq('id', authUser.id)
        .maybeSingle();

      if (profile?.role) resolvedRole = normalizeRole(profile.role);
      if (profile?.anonymous_code) anonymousCode = profile.anonymous_code;
    } catch {
      // Keep app_metadata role if profiles lookup fails
    }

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
      createdAt: authUser.created_at || new Date().toISOString(),
    };
    setSession(nextSession);
    setLoading(false);
    return nextSession;
  }, []);

  useEffect(() => {
    if (!useSupabase || !supabase) {
      setLoading(false);
      return undefined;
    }

    let active = true;
    (async () => {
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
    })();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) hydrateSupabaseSession(nextSession);
    });

    return () => {
      active = false;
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
  }, [useSupabase]);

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
      await hydrateSupabaseSession(data.session);
      return { session: data.session, error: null, requiresConfirmation: false };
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
        if (hydrated && hydrated.role === 'candidate' && (role === 'recruiter' || role === 'reviewer')) {
          await supabase.auth.signOut().catch(() => {});
          setSession(null);
          return {
            session: null,
            error: {
              message: 'This account is registered as a Candidate and cannot sign in as Recruiter or Admin.',
            },
          };
        }
      }
      return { session: data?.session || null, error: null };
    },
    [useSupabase, signInDemo, hydrateSupabaseSession]
  );

  const signOut = useCallback(async () => {
    if (useSupabase && supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    try {
      window.localStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
    setSession(null);
  }, [useSupabase]);

  const value = useMemo(
    () => ({
      session,
      role: session?.role || 'candidate',
      loading,
      isAuthenticated: Boolean(session),
      isSupabaseAuth: useSupabase,
      signUp,
      signIn,
      signInDemo,
      signOut,
    }),
    [session, loading, useSupabase, signUp, signIn, signInDemo, signOut]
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
