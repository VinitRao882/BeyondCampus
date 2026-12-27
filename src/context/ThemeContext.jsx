import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

const ThemeContext = createContext(null);
const STORAGE_KEY = 'theme';

function getSystemPrefersDark() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function readStoredPreference() {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    return val === 'light' || val === 'dark' ? val : null;
  } catch {
    return null;
  }
}

function applyThemeToDocument(resolvedTheme, storedPreference) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', resolvedTheme === 'dark');

  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute(
      'content',
      storedPreference === 'light' || storedPreference === 'dark'
        ? storedPreference
        : 'light dark'
    );
  }

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute(
      'content',
      resolvedTheme === 'dark' ? '#0B111A' : '#064E3B'
    );
  }
}

export function ThemeProvider({ children }) {
  const [storedPref, setStoredPref] = useState(readStoredPreference);
  const [systemDark, setSystemDark] = useState(getSystemPrefersDark);

  const theme = storedPref ?? (systemDark ? 'dark' : 'light');

  // Keep DOM class & color-scheme meta synced with active preference
  useEffect(() => {
    applyThemeToDocument(theme, storedPref);
  }, [theme, storedPref]);

  // Listen to OS color-scheme changes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event) => setSystemDark(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Sync theme override across browser tabs
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key !== STORAGE_KEY) return;
      const next =
        event.newValue === 'light' || event.newValue === 'dark'
          ? event.newValue
          : null;
      setStoredPref(next);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setTheme = useCallback((nextTheme) => {
    const normalized = nextTheme === 'dark' ? 'dark' : 'light';
    const currentSystem = getSystemPrefersDark() ? 'dark' : 'light';
    try {
      if (normalized === currentSystem) {
        window.localStorage.removeItem(STORAGE_KEY);
        setStoredPref(null);
      } else {
        window.localStorage.setItem(STORAGE_KEY, normalized);
        setStoredPref(normalized);
      }
    } catch {
      setStoredPref(normalized);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
  }, [theme, setTheme]);

  const value = useMemo(
    () => ({
      theme,
      isDark: theme === 'dark',
      storedPreference: storedPref,
      setTheme,
      toggleTheme,
    }),
    [theme, storedPref, setTheme, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside <ThemeProvider>');
  }
  return ctx;
}
