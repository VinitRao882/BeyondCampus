import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

const AuthContext = createContext(null);
const SESSION_KEY = 'bc_demo_session';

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
  const [session, setSession] = useState(readStoredSession);

  useEffect(() => {
    try {
      if (session) {
        window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } else {
        window.localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, [session]);

  const signUp = useCallback((payload) => {
    const role =
      payload.role === 'reviewer' || payload.role === 'recruiter'
        ? payload.role
        : 'candidate';

    const displayId =
      role === 'candidate'
        ? generateBlindId(payload.email || payload.fullName || 'bc')
        : role === 'reviewer'
        ? `REV-${Math.floor(10 + Math.random() * 89)}`
        : `REC-${Math.floor(10 + Math.random() * 89)}`;

    const next = {
      id: displayId,
      role,
      email: payload.email,
      fullName: payload.fullName || '',
      college: payload.college || '',
      organization: payload.organization || '',
      specialty: payload.specialty || '',
      createdAt: new Date().toISOString(),
    };
    setSession(next);
    return next;
  }, []);

  const signIn = useCallback(({ role, email }) => {
    const normalizedRole =
      role === 'reviewer' || role === 'recruiter' ? role : 'candidate';
    const next = {
      id:
        normalizedRole === 'candidate'
          ? 'BC-101'
          : normalizedRole === 'reviewer'
          ? 'REV-07'
          : 'REC-01',
      role: normalizedRole,
      email,
      fullName:
        normalizedRole === 'candidate'
          ? 'Demo Candidate'
          : normalizedRole === 'reviewer'
          ? 'Demo Reviewer'
          : 'Demo Recruiter',
      createdAt: new Date().toISOString(),
    };
    setSession(next);
    return next;
  }, []);

  const signOut = useCallback(() => {
    setSession(null);
  }, []);

  const value = useMemo(
    () => ({
      session,
      isAuthenticated: Boolean(session),
      signUp,
      signIn,
      signOut,
    }),
    [session, signUp, signIn, signOut]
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
