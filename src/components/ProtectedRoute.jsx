import { Link, Navigate, useLocation } from 'react-router-dom';
import { Loader2, ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useI18n } from '../hooks/useI18n';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, role, loading, isSupabaseAuth, signInDemo } = useAuth();
  const { t } = useI18n();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center px-4">
        <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 shadow-xs">
          <Loader2 className="h-4 w-4 animate-spin text-[#059669]" />
          <span>{t.auth.checkingSession}</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    return (
      <div className="mx-auto max-w-lg px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-amber-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-center gap-2.5 text-amber-800">
            <ShieldAlert className="h-6 w-6 shrink-0" />
            <h1 className="text-xl font-bold text-slate-900">
              {t.auth.accessDeniedTitle}
            </h1>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            {t.auth.accessDeniedDesc}{' '}
            <strong className="text-slate-900">{allowedRoles.join(' / ')}</strong>{' '}
            (current: <strong className="text-slate-900">{role}</strong>).
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            {!isSupabaseAuth && (
              <button
                type="button"
                onClick={() => signInDemo(allowedRoles[0])}
                className="rounded-xl bg-[#065f46] px-4 py-2 text-xs font-semibold text-white hover:bg-[#059669]"
              >
                {t.auth.switchDemoRole}: {allowedRoles[0]}
              </button>
            )}
            <Link
              to="/login"
              state={{ from: location }}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              {t.auth.switchAccount}
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{t.nav.home}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
