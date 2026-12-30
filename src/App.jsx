import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, Link } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { BeyondCampusProvider } from './hooks/useBeyondCampusState';
import { I18nProvider, useI18n } from './hooks/useI18n';
import { applyWhiteLabelBranding, BRAND } from './config/brand';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import OfflineBanner from './components/OfflineBanner';
import ProtectedRoute from './components/ProtectedRoute';
import LangToggle from './components/LangToggle';
import ThemeToggle from './components/ThemeToggle';
import BrandLogo from './components/BrandLogo';
import Landing from './pages/Landing';
import Auth from './pages/Auth';
import VerifyProof from './pages/VerifyProof';
import CandidateProfile from './pages/candidate/Profile';
import CandidateDashboard from './pages/candidate/Dashboard';
import TaskBrief from './pages/candidate/TaskBrief';
import Workspace from './pages/candidate/Workspace';
import LiveViva from './pages/candidate/LiveViva';
import ProofCard from './pages/candidate/ProofCard';
import Console from './pages/reviewer/Console';
import Dashboard from './pages/recruiter/Dashboard';
import Comparison from './pages/recruiter/Comparison';
import RevealGate from './pages/recruiter/RevealGate';

function LandingTopBar({ isOnline }) {
  const { t } = useI18n();
  const { session } = useAuth();
  const { pathname } = useLocation();
  const isLoginRoute = pathname === '/login';
  const isSignupRoute = pathname === '/signup' || pathname === '/auth';

  return (
    <header className="lg-chrome sticky top-0 z-40 border-b">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" aria-label={`${BRAND.name} Home`} className="inline-flex shrink-0 items-center rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#575757]">
          <BrandLogo size="md" showDivider />
        </Link>

        <div className="flex items-center gap-2">
          <span
            title={isOnline ? t.status.online : t.status.offline}
            aria-live="polite"
            className={`hidden h-8 items-center gap-2 px-3 text-xs font-medium whitespace-nowrap sm:inline-flex ${isOnline ? 'lg-pill' : 'lg-pill-amber'}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${isOnline ? 'bg-[#eb5e28]' : 'bg-[#ca4713] dark:bg-[#ef7f53]'}`} aria-hidden="true" />
            <span>{isOnline ? t.status.online : t.status.savedLocal}</span>
          </span>

          <Link to="/verify" className="lg-pill hidden h-8 items-center px-3 text-xs font-medium sm:inline-flex">{t.shell.navItems.verify}</Link>

          <LangToggle />

          <ThemeToggle />

          {session ? (
            <Link
              to={session.role === 'reviewer' || session.role === 'admin' ? '/reviewer/console' : session.role === 'recruiter' ? '/recruiter/dashboard' : '/candidate/dashboard'}
              className="lg-pill inline-flex h-8 items-center gap-1.5 px-3 text-xs font-semibold whitespace-nowrap sm:px-3.5"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#eb5e28]" aria-hidden="true" />
              <span className="font-mono-tabular">{session.id}</span>
            </Link>
          ) : isLoginRoute ? (
            <Link to="/signup" className="lg-pill inline-flex h-8 items-center px-3.5 text-xs font-medium whitespace-nowrap sm:px-4">
              {t.shell.signUp}
            </Link>
          ) : isSignupRoute ? (
            <Link to="/login" className="lg-pill inline-flex h-8 items-center px-3.5 text-xs font-medium whitespace-nowrap sm:px-4">
              {t.shell.signIn}
            </Link>
          ) : (
            <Link to="/login" className="lg-pill-primary inline-flex h-8 items-center px-3.5 text-xs font-semibold whitespace-nowrap sm:px-4">
              {t.shell.signIn}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

function AppLayout() {
  const { pathname } = useLocation();
  const isLanding = pathname === '/';
  const isAuthPage = pathname === '/auth' || pathname === '/signup' || pathname === '/login';
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('bc_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));

  useEffect(() => {
    try {
      window.localStorage.setItem('bc_sidebar_collapsed', sidebarCollapsed ? 'true' : 'false');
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
    if (isLanding || isAuthPage) return undefined;
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        handleToggleSidebar();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLanding, isAuthPage]);

  useEffect(() => {
    applyWhiteLabelBranding();
  }, []);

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
      <div className="lg-backdrop flex min-h-screen flex-col text-[#252422] dark:text-[#fffcf2]">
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
    <div className="vercel-canvas flex min-h-screen text-[#252422] dark:text-[#fffcf2]">
      <Sidebar open={sidebarOpen} collapsed={sidebarCollapsed} onClose={() => setSidebarOpen(false)} isOnline={isOnline} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar sidebarOpen={sidebarOpen} sidebarCollapsed={sidebarCollapsed} onToggleSidebar={handleToggleSidebar} isOnline={isOnline} />
        <OfflineBanner isOnline={isOnline} />
        <main className="flex-1">
          <Routes>
            <Route path="/verify" element={<VerifyProof />} />
            <Route
              path="/candidate/dashboard"
              element={
                <ProtectedRoute allowedRoles={['candidate']}>
                  <CandidateDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/candidate/profile"
              element={
                <ProtectedRoute allowedRoles={['candidate']}>
                  <CandidateProfile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/candidate/task"
              element={
                <ProtectedRoute allowedRoles={['candidate']}>
                  <TaskBrief />
                </ProtectedRoute>
              }
            />
            <Route
              path="/candidate/workspace"
              element={
                <ProtectedRoute allowedRoles={['candidate']}>
                  <Workspace />
                </ProtectedRoute>
              }
            />
            <Route
              path="/candidate/viva"
              element={
                <ProtectedRoute allowedRoles={['candidate']}>
                  <LiveViva />
                </ProtectedRoute>
              }
            />
            <Route
              path="/candidate/proof-card"
              element={
                <ProtectedRoute allowedRoles={['candidate']}>
                  <ProofCard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reviewer/console"
              element={
                <ProtectedRoute allowedRoles={['reviewer', 'admin']}>
                  <Console />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['reviewer', 'admin']}>
                  <Console />
                </ProtectedRoute>
              }
            />
            <Route
              path="/recruiter/dashboard"
              element={
                <ProtectedRoute allowedRoles={['recruiter']}>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/recruiter/comparison"
              element={
                <ProtectedRoute allowedRoles={['recruiter']}>
                  <Comparison />
                </ProtectedRoute>
              }
            />
            <Route
              path="/recruiter/reveal"
              element={
                <ProtectedRoute allowedRoles={['recruiter']}>
                  <RevealGate />
                </ProtectedRoute>
              }
            />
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
          <BeyondCampusProvider>
            <BrowserRouter>
              <AppLayout />
            </BrowserRouter>
          </BeyondCampusProvider>
        </I18nProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
