import { Link, Navigate, useLocation } from 'react-router-dom';
import { Loader2, ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../hooks/useI18n';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, role, loading, isSupabaseAuth, signInDemo } = useAuth();
  const { t } = useI18n();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center px-4">
        <div className="lg-card inline-flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-medium">
          <Loader2 className="h-4 w-4 animate-spin text-[#eb5e28]" />
          <span>{t.protected.verifying}</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const inferredRole =
      allowedRoles && allowedRoles.length === 1
        ? allowedRoles[0]
        : location.pathname.startsWith('/recruiter')
        ? 'recruiter'
        : location.pathname.startsWith('/reviewer') || location.pathname.startsWith('/admin')
        ? 'reviewer'
        : 'candidate';

    return (
      <Navigate
        to={`/login?role=${inferredRole}`}
        state={{ from: location }}
        replace
      />
    );
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    const roleLabel = (r) => t.authPage.roles[r]?.label || r;
    const ownWorkspace =
      role === 'reviewer' || role === 'admin'
        ? '/reviewer/console'
        : role === 'recruiter'
        ? '/recruiter/dashboard'
        : '/candidate/task';

    return (
      <div className="mx-auto max-w-lg px-4 py-14 sm:px-6">
        <div className="lg-card rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-2.5 text-[#ca4713] dark:text-[#ef7f53]">
            <ShieldAlert className="h-5 w-5 shrink-0" />
            <h1 className="font-display text-xl font-semibold text-[#252422] dark:text-[#fffcf2]">
              {t.protected.title}
            </h1>
          </div>
          <p className="mt-2 text-sm text-[#403d39] dark:text-[#ccc5b9]">
            {t.protected.requiresTpl
              .replace('{roles}', allowedRoles.map(roleLabel).join(' / '))
              .replace('{current}', roleLabel(role))}
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            <Link
              to={ownWorkspace}
              className="lg-pill-primary inline-flex h-9 items-center px-4 text-xs font-semibold"
            >
              {t.authPage.openWorkspace}
            </Link>
            {!isSupabaseAuth && (
              <button
                type="button"
                onClick={() => signInDemo({ role: allowedRoles[0] })}
                className="lg-pill inline-flex h-9 items-center px-4 text-xs font-semibold"
              >
                {t.protected.switchDemo} {roleLabel(allowedRoles[0])}
              </button>
            )}
            <Link
              to={`/login?role=${allowedRoles[0]}`}
              state={{ from: location }}
              className="lg-pill inline-flex h-9 items-center px-4 text-xs font-semibold"
            >
              {t.protected.signInAs} {roleLabel(allowedRoles[0])}
            </Link>
            <Link
              to="/"
              className="lg-pill inline-flex h-9 items-center gap-1 px-3 text-xs font-medium"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{t.protected.overview}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
