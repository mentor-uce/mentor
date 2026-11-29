import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { Spinner } from '@/shared/ui';
import { useAuth } from '../context/AuthProvider';
import { UserRole } from '../types/auth.types';

export interface RequireRoleProps {
  /** Authorized roles allowed to access the wrapped route(s) */
  allowedRoles: UserRole[];
  /** Optional wrapped elements; falls back to React Router `<Outlet />` */
  children?: React.ReactNode;
}

/**
 * RequireRole
 *
 * Role-based route guard checking whether the authenticated user holds at least
 * one role in `allowedRoles` (`'STUDENT' | 'TUTOR' | 'ADMIN'`).
 * Redirects to `/unauthorized` when the user lacks the required permissions (MEN-28).
 *
 * Security notice: Frontend role guards strictly complement navigation UX and
 * NEVER replace server-side authorization enforcement in the backend / API Gateway.
 */
export const RequireRole: React.FC<RequireRoleProps> = ({
  allowedRoles,
  children,
}) => {
  const { status, user, hasRole } = useAuth();

  if (status === 'initializing') {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-8">
        <Spinner size="lg" label="Validando permisos de rol..." />
      </div>
    );
  }

  const isAuthorized =
    user !== null && allowedRoles.some((role) => hasRole(role));

  if (!isAuthorized) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <>{children ?? <Outlet />}</>;
};
