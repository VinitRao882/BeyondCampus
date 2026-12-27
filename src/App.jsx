import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, Link } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { I18nProvider, useI18n } from './hooks/useI18n';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import OfflineBanner from './components/OfflineBanner';
import ThemeToggle from './components/ThemeToggle';
import Landing from './pages/Landing';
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

  return (
    <header className="sticky top-0 z-40 border-b border-transparent bg-[#F6F6F7]/85 backdrop-blur-md dark:bg-[#0A0A0B]/85">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          to="/"
          className="inline-flex shrink-0 items-center gap-2 rounded-md py-1 text-[#18181B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 dark:text-[#F4F4F5]"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 18 18"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect
              x="1.5"
              y="1.5"
              width="15"
              height="15"
              rx="4"
              className="stroke-[#18181B] dark:stroke-[#F4F4F5]"
              strokeWidth="1.5"
            />
            <path
              d="M5.5 9.2L7.9 11.6L12.5 6.7"
              className="stroke-[#059669] dark:stroke-[#10B981]"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-[15px] font-semibold leading-none tracking-[-0.02em]">
            {t.brand}
          </span>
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

          <Link
            to="/recruiter/comparison"
            className="hidden h-7 items-center rounded-full border border-[#E4E4E7] bg-white px-3.5 text-xs font-medium text-[#18181B] whitespace-nowrap transition-colors hover:border-[#D4D4D8] hover:bg-[#EFEFF1] sm:inline-flex dark:border-[#222226] dark:bg-[#141417] dark:text-[#F4F4F5] dark:hover:border-[#32323A] dark:hover:bg-[#1A1A1F]"
          >
            {t.nav.ctaPill}
          </Link>
        </div>
      </div>
    </header>
  );
}

function AppLayout() {
  const { pathname } = useLocation();
  const isLanding = pathname === '/';
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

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

  if (isLanding) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F6F6F7] text-[#18181B] dark:bg-[#0A0A0B] dark:text-[#F4F4F5]">
        <LandingTopBar isOnline={isOnline} />
        <OfflineBanner isOnline={isOnline} />
        <main className="flex-1">
          <Landing />
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F6F6F7] text-[#18181B] dark:bg-[#0A0A0B] dark:text-[#F4F4F5]">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        isOnline={isOnline}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar
          onOpenSidebar={() => setSidebarOpen(true)}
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
      <I18nProvider>
        <BrowserRouter>
          <AppLayout />
        </BrowserRouter>
      </I18nProvider>
    </ThemeProvider>
  );
}
