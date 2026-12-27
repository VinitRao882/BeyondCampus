import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, Link } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { I18nProvider, useI18n } from './hooks/useI18n';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import OfflineBanner from './components/OfflineBanner';
import ThemeToggle from './components/ThemeToggle';
import BrandLogo from './components/BrandLogo';
import Landing from './pages/Landing';
import Auth from './pages/Auth';
import TaskBrief from './pages/candidate/TaskBrief';
import Workspace from './pages/candidate/Workspace';
import LiveViva from './pages/candidate/LiveViva';
import ProofCard from './pages/candidate/ProofCard';
import Console from './pages/reviewer/Console';
import Dashboard from './pages/recruiter/Dashboard';
import Comparison from './pages/recruiter/Comparison';
import RevealGate from './pages/recruiter/RevealGate';

function LandingTopBar({ isOnline }) {
  const { lang, setLang, t } = useI18n();
  const { session } = useAuth();

  return (
    <header className="lg-chrome sticky top-0 z-40 border-b">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          to="/"
          aria-label="BeyondCampus Home"
          className="inline-flex shrink-0 items-center rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 dark:focus-visible:ring-[#10B981]/40"
        >
          <BrandLogo size="md" showDivider />
        </Link>

        <div className="flex items-center gap-2">
          <span
            title={isOnline ? t.status.online : t.status.offline}
            aria-live="polite"
            className={`hidden h-8 items-center gap-2 px-3 text-xs font-medium whitespace-nowrap sm:inline-flex ${
              isOnline ? 'lg-pill' : 'lg-pill-amber'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isOnline
                  ? 'bg-[#059669] dark:bg-[#34D399]'
                  : 'bg-[#D97706] dark:bg-[#FBBF24]'
              }`}
              aria-hidden="true"
            />
            <span>{isOnline ? t.status.online : t.status.savedLocal}</span>
          </span>

          {/* Split Liquid Glass EN | हिं Pill (matching reference divider pill) */}
          <div
            role="group"
            aria-label="Language"
            className="lg-group inline-flex h-8 items-center p-0.5"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={`inline-flex h-full items-center rounded-full px-2.5 text-[11px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 ${
                lang === 'en'
                  ? 'bg-[#18181B] text-white shadow-xs dark:bg-white/22 dark:text-[#FAFAFA]'
                  : 'text-[#52525B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
              }`}
            >
              EN
            </button>
            <span className="lg-divider" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setLang('hi')}
              aria-pressed={lang === 'hi'}
              className={`inline-flex h-full items-center rounded-full px-2.5 text-[11px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 ${
                lang === 'hi'
                  ? 'bg-[#18181B] text-white shadow-xs dark:bg-white/22 dark:text-[#FAFAFA]'
                  : 'text-[#52525B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
              }`}
            >
              हिं
            </button>
          </div>

          <ThemeToggle />

          {session ? (
            <Link
              to={
                session.role === 'reviewer'
                  ? '/reviewer/console'
                  : session.role === 'recruiter'
                  ? '/recruiter/dashboard'
                  : '/candidate/task'
              }
              className="lg-pill hidden h-8 items-center gap-1.5 px-3.5 text-xs font-semibold text-[#047857] whitespace-nowrap sm:inline-flex dark:text-[#6EE7B7]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#059669] dark:bg-[#34D399]" aria-hidden="true" />
              <span className="font-mono-tabular">{session.id}</span>
            </Link>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="lg-pill hidden h-8 items-center px-3.5 text-xs font-medium whitespace-nowrap md:inline-flex"
              >
                Sign in
              </Link>
              <Link
                to="/signup"
                className="lg-pill-primary inline-flex h-8 items-center px-4 text-xs font-semibold whitespace-nowrap"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function AppLayout() {
  const { pathname } = useLocation();
  const isLanding = pathname === '/';
  const isAuthPage =
    pathname === '/auth' || pathname === '/signup' || pathname === '/login';
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('bc_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'bc_sidebar_collapsed',
        sidebarCollapsed ? 'true' : 'false'
      );
    } catch {
      // Ignore storage errors
    }
  }, [sidebarCollapsed]);

  const handleToggleSidebar = () => {
    if (window.matchMedia('(min-width: 1024px)').matches) {
      setSidebarCollapsed((prev) => !prev);
    } else {
      setSidebarOpen((prev) => !prev);
    }
  };

  useEffect(() => {
    if (isLanding) return undefined;
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        handleToggleSidebar();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLanding]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isLanding || isAuthPage) {
    return (
      <div className="lg-backdrop flex min-h-screen flex-col text-[#09090B] dark:text-[#FAFAFA]">
        <LandingTopBar isOnline={isOnline} />
        <OfflineBanner isOnline={isOnline} />
        <main className="flex-1">
          {isLanding ? (
            <Landing />
          ) : (
            <Auth defaultMode={pathname === '/login' ? 'signin' : 'signup'} />
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="vercel-canvas flex min-h-screen text-[#09090B] dark:text-[#EDEDED]">
      <Sidebar
        open={sidebarOpen}
        collapsed={sidebarCollapsed}
        onClose={() => setSidebarOpen(false)}
        isOnline={isOnline}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar
          sidebarOpen={sidebarOpen}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={handleToggleSidebar}
          isOnline={isOnline}
        />
        <OfflineBanner isOnline={isOnline} />
        <main className="flex-1">
          <Routes>
            <Route path="/candidate/task" element={<TaskBrief />} />
            <Route path="/candidate/workspace" element={<Workspace />} />
            <Route path="/candidate/viva" element={<LiveViva />} />
            <Route path="/candidate/proof-card" element={<ProofCard />} />
            <Route path="/reviewer/console" element={<Console />} />
            <Route path="/recruiter/dashboard" element={<Dashboard />} />
            <Route path="/recruiter/comparison" element={<Comparison />} />
            <Route path="/recruiter/reveal" element={<RevealGate />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <I18nProvider>
          <BrowserRouter>
            <AppLayout />
          </BrowserRouter>
        </I18nProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
