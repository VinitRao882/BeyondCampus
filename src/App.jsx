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
    <header className="sticky top-0 z-40 border-b border-transparent bg-[#F6F6F7]/85 backdrop-blur-md dark:bg-[#0A0A0B]/85">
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
            className={`hidden h-7 items-center gap-2 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap sm:inline-flex ${
              isOnline
                ? 'border-[#E4E4E7] bg-white text-[#64748B] dark:border-[#222226] dark:bg-[#141417] dark:text-[#8A8A93]'
                : 'border-[#D97706]/40 bg-[#D97706]/10 text-[#92400E] dark:border-[#F59E0B]/30 dark:bg-[#F59E0B]/10 dark:text-[#FCD34D]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isOnline
                  ? 'bg-[#059669] dark:bg-[#10B981]'
                  : 'bg-[#D97706] dark:bg-[#F59E0B]'
              }`}
              aria-hidden="true"
            />
            <span>{isOnline ? t.status.online : t.status.savedLocal}</span>
          </span>

          <div
            role="group"
            aria-label="Language"
            className="inline-flex h-7 items-center rounded-md border border-[#E4E4E7] bg-white p-0.5 dark:border-[#222226] dark:bg-[#141417]"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={`inline-flex h-full items-center rounded px-2 text-[11px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 ${
                lang === 'en'
                  ? 'bg-[#18181B] text-white dark:bg-[#F4F4F5] dark:text-[#0A0A0B]'
                  : 'text-[#64748B] hover:text-[#18181B] dark:text-[#8A8A93] dark:hover:text-[#F4F4F5]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('hi')}
              aria-pressed={lang === 'hi'}
              className={`inline-flex h-full items-center rounded px-2 text-[11px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 ${
                lang === 'hi'
                  ? 'bg-[#18181B] text-white dark:bg-[#F4F4F5] dark:text-[#0A0A0B]'
                  : 'text-[#64748B] hover:text-[#18181B] dark:text-[#8A8A93] dark:hover:text-[#F4F4F5]'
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
              className="hidden h-7 items-center gap-1.5 rounded-full border border-[#059669]/30 bg-[#059669]/10 px-3 text-xs font-medium text-[#047857] whitespace-nowrap sm:inline-flex dark:border-[#10B981]/30 dark:bg-[#10B981]/10 dark:text-[#34D399]"
            >
              <span className="font-mono-tabular">{session.id}</span>
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden h-7 items-center rounded-md px-2.5 text-xs font-medium text-[#52525B] whitespace-nowrap transition-colors hover:text-[#09090B] md:inline-flex dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]"
              >
                Sign in
              </Link>
              <Link
                to="/signup"
                className="inline-flex h-7 items-center rounded-full bg-[#059669] px-3.5 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[#047857] dark:bg-[#10B981] dark:text-[#0A0A0B] dark:hover:bg-[#34D399]"
              >
                Sign up
              </Link>
            </>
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
      <div className="flex min-h-screen flex-col bg-[#F6F6F7] text-[#18181B] dark:bg-[#0A0A0B] dark:text-[#F4F4F5]">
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
    <div className="flex min-h-screen bg-[#EAECEF] text-[#09090B] dark:bg-[#070709] dark:text-[#FAFAFA]">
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
