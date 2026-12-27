import { Link, Navigate, useLocation } from 'react-router-dom';
import { Loader2, ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, role, loading, isSupabaseAuth, signInDemo } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center px-4">
        <div className="lg-card inline-flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-medium">
          <Loader2 className="h-4 w-4 animate-spin text-[#eb5e28]" />
          <span>Verifying session…</span>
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
        <div className="lg-card rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-2.5 text-[#ca4713] dark:text-[#ef7f53]">
            <ShieldAlert className="h-5 w-5 shrink-0" />
            <h1 className="font-display text-xl font-semibold text-[#252422] dark:text-[#fffcf2]">
              Role Access Required
            </h1>
          </div>
          <p className="mt-2 text-sm text-[#403d39] dark:text-[#ccc5b9]">
            This workspace requires role{' '}
            <strong className="text-[#252422] dark:text-[#fffcf2]">
              {allowedRoles.join(' / ')}
            </strong>{' '}
            (signed in as <strong className="font-mono-tabular">{role}</strong>).
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            {!isSupabaseAuth && (
              <button
                type="button"
                onClick={() => signInDemo({ role: allowedRoles[0] })}
                className="lg-pill-primary inline-flex h-9 items-center px-4 text-xs font-semibold"
              >
                Switch Demo Role → {allowedRoles[0]}
              </button>
            )}
            <Link
              to={`/login?role=${allowedRoles[0]}`}
              state={{ from: location }}
              className="lg-pill inline-flex h-9 items-center px-4 text-xs font-semibold"
            >
              Sign in as {allowedRoles[0]}
            </Link>
            <Link
              to="/"
              className="lg-pill inline-flex h-9 items-center gap-1 px-3 text-xs font-medium"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Overview</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
