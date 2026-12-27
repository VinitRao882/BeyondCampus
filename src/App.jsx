import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { I18nProvider } from './hooks/useI18n';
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
  return (
    <I18nProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
          <Navbar />
          <OfflineBanner />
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
          <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
            BeyondCampus · Team Cryptora — Incursion 2027 (Track 3: FH-4 Proof
            Over Pedigree) · Prototype with synthetic data
          </footer>
        </div>
      </BrowserRouter>
    </I18nProvider>
  );
}
