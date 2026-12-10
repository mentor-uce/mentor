import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Spinner } from '@/shared/ui';
import { useAuth } from '../context/AuthProvider';
import { buildLoginRedirectUrl } from '../utils';

export interface RequireAuthProps {
  /** Optional wrapped elements; falls back to React Router `<Outlet />` */
  children?: React.ReactNode;
}

/**
 * RequireAuth
 *
 * Route guard enforcing an active Keycloak OIDC session (MEN-28):
 * - Displays an accessible `Spinner` while `status === 'initializing'` or while signing out
 * - Redirects unauthenticated visitors to `/login?redirect=<sanitized_current_route>`
 *   using `buildLoginRedirectUrl` to prevent Open Redirect vulnerabilities
 * - Note: Frontend guards enhance UX only and never replace backend API authorization
 */
export const RequireAuth: React.FC<RequireAuthProps> = ({ children }) => {
  const { status, isAuthenticated, sessionExpired, isLoggingOut } = useAuth();
  const location = useLocation();

  if (status === 'initializing') {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-8">
        <Spinner size="lg" label="Verificando sesión institucional..." />
      </div>
    );
  }

  // While Keycloak closes the session, never redirect to /login: that would start a new
  // sign-in that competes with the sign-out and can bring the user straight back in.
  if (isLoggingOut) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-8">
        <Spinner size="lg" label="Cerrando sesión..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    const currentRoute = `${location.pathname}${location.search}${location.hash}`;
    return (
      <Navigate
        to={buildLoginRedirectUrl(
          currentRoute,
          sessionExpired ? 'session_expired' : undefined,
        )}
        replace
      />
    );
  }

  return <>{children ?? <Outlet />}</>;
};
