import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { I18nProvider } from './hooks/useI18n';
import { AuthProvider } from './hooks/useAuth';
import { BeyondCampusProvider } from './hooks/useBeyondCampusState';
import Navbar from './components/Navbar';
import OfflineBanner from './components/OfflineBanner';
import ProtectedRoute from './components/ProtectedRoute';
import Landing from './pages/Landing';
import Login from './pages/Login';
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
      <AuthProvider>
        <BeyondCampusProvider>
          <BrowserRouter>
            <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
              <Navbar />
              <OfflineBanner />
              <main className="flex-1">
                <Routes>
                  <Route path="/" element={<Landing />} />
                  <Route path="/login" element={<Login />} />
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
                      <ProtectedRoute allowedRoles={['reviewer']}>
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
          </BrowserRouter>
        </BeyondCampusProvider>
      </AuthProvider>
    </I18nProvider>
  );
}
