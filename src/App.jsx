import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { I18nProvider } from './hooks/useI18n';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import OfflineBanner from './components/OfflineBanner';
import Landing from './pages/Landing';
import TaskBrief from './pages/candidate/TaskBrief';
import Workspace from './pages/candidate/Workspace';
import LiveViva from './pages/candidate/LiveViva';
import ProofCard from './pages/candidate/ProofCard';
import Console from './pages/reviewer/Console';
import Dashboard from './pages/recruiter/Dashboard';
import Comparison from './pages/recruiter/Comparison';
import RevealGate from './pages/recruiter/RevealGate';

export default function App() {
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

  return (
    <ThemeProvider>
      <I18nProvider>
        <BrowserRouter>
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
                  <Route path="/" element={<Landing />} />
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
        </BrowserRouter>
      </I18nProvider>
    </ThemeProvider>
  );
}
