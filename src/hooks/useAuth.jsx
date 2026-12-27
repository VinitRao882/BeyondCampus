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

const DEMO_AUTH_KEY = 'beyondcampus:demo-auth:v1';
const VALID_ROLES = new Set(['candidate', 'reviewer', 'recruiter']);

function normalizeRole(candidateRole) {
  return VALID_ROLES.has(candidateRole) ? candidateRole : 'candidate';
}

function loadDemoSession() {
  try {
    const raw = localStorage.getItem(DEMO_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.email || !VALID_ROLES.has(parsed.role)) return null;
    return parsed;
  } catch {
    return null;
  }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const useSupabase = Boolean(supabase && isSupabaseConfigured && ENV.authMode !== 'demo');

  const [user, setUser] = useState(() => (useSupabase ? null : loadDemoSession()));
  const [role, setRole] = useState(() => (useSupabase ? 'candidate' : loadDemoSession()?.role || 'candidate'));
  const [anonymousCode, setAnonymousCode] = useState(() =>
    useSupabase ? null : loadDemoSession()?.anonymousCode || 'BC-104'
  );
  const [accessToken, setAccessToken] = useState(null);
  const [loading, setLoading] = useState(useSupabase);

  const hydrateSupabaseUser = useCallback(async (session) => {
    if (!supabase || !session?.user) {
      setUser(null);
      setRole('candidate');
      setAnonymousCode(null);
      setAccessToken(null);
      setLoading(false);
      return;
    }

    const authUser = session.user;
    setAccessToken(session.access_token || null);

    // Trust ONLY app_metadata or RLS-protected profiles table for role (never user_metadata)
    let resolvedRole = normalizeRole(authUser.app_metadata?.role);
    let code = null;

    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, anonymous_code')
        .eq('id', authUser.id)
        .maybeSingle();

      if (profile?.role) {
        resolvedRole = normalizeRole(profile.role);
      }
      if (profile?.anonymous_code) {
        code = profile.anonymous_code;
      }
    } catch {
      // Fall back to app_metadata role if profiles table isn't created yet
    }

    setUser({
      id: authUser.id,
      email: authUser.email,
      role: resolvedRole,
    });
    setRole(resolvedRole);
    setAnonymousCode(code);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!useSupabase || !supabase) {
      setLoading(false);
      return undefined;
    }

    let active = true;

    (async () => {
      try {
        // Verify token with getClaims() first per Supabase Auth best practices, then read session token
        if (typeof supabase.auth.getClaims === 'function') {
          const { data: claimsData } = await supabase.auth.getClaims();
          if (!claimsData?.claims) {
            if (active) await hydrateSupabaseUser(null);
            return;
          }
        }
        const { data: sessionData } = await supabase.auth.getSession();
        if (active) {
          await hydrateSupabaseUser(sessionData?.session || null);
        }
      } catch {
        if (active) await hydrateSupabaseUser(null);
      }
    })();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) {
        hydrateSupabaseUser(session);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [useSupabase, hydrateSupabaseUser]);

  const signInWithPassword = useCallback(
    async ({ email, password }) => {
      if (!useSupabase || !supabase) {
        return { error: new Error('Supabase Auth is not configured in .env.local') };
      }
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (!error && data?.session) {
        await hydrateSupabaseUser(data.session);
      }
      return { data, error };
    },
    [useSupabase, hydrateSupabaseUser]
  );

  const signUpWithPassword = useCallback(
    async ({ email, password }) => {
      if (!useSupabase || !supabase) {
        return { error: new Error('Supabase Auth is not configured in .env.local') };
      }
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (!error && data?.session) {
        await hydrateSupabaseUser(data.session);
      }
      return { data, error };
    },
    [useSupabase, hydrateSupabaseUser]
  );

  const signInDemo = useCallback(
    (selectedRole = 'candidate') => {
      if (useSupabase) return;
      const safeRole = normalizeRole(selectedRole);
      const demoUser = {
        id: `demo-${safeRole}`,
        email: `${safeRole}@beyondcampus.demo`,
        role: safeRole,
        anonymousCode: safeRole === 'candidate' ? 'BC-104' : null,
      };
      try {
        localStorage.setItem(DEMO_AUTH_KEY, JSON.stringify(demoUser));
      } catch {
        // Ignore storage errors
      }
      setUser(demoUser);
      setRole(safeRole);
      setAnonymousCode(demoUser.anonymousCode);
      setAccessToken(null);
    },
    [useSupabase]
  );

  const signOut = useCallback(async () => {
    if (useSupabase && supabase) {
      await supabase.auth.signOut();
    } else {
      try {
        localStorage.removeItem(DEMO_AUTH_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    setUser(null);
    setRole('candidate');
    setAnonymousCode(null);
    setAccessToken(null);
  }, [useSupabase]);

  const value = useMemo(
    () => ({
      user,
      role,
      anonymousCode,
      accessToken,
      loading,
      isAuthenticated: Boolean(user),
      isSupabaseAuth: useSupabase,
      signInWithPassword,
      signUpWithPassword,
      signInDemo,
      signOut,
    }),
    [
      user,
      role,
      anonymousCode,
      accessToken,
      loading,
      useSupabase,
      signInWithPassword,
      signUpWithPassword,
      signInDemo,
      signOut,
    ]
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
