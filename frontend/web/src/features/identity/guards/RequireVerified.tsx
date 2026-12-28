import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { Spinner } from '@/shared/ui';
import { useAuth } from '../context/AuthProvider';

export interface RequireVerifiedProps {
  /** Optional wrapped elements; falls back to React Router `<Outlet />` */
  children?: React.ReactNode;
}

/**
 * RequireVerified
 *
 * Route guard ensuring the authenticated user has confirmed their institutional
 * `@uce.edu.ec` email (`user.emailVerified === true`) before accessing protected
 * capabilities such as Tutor Mode activation or tutoring sessions (MEN-28).
 */
export const RequireVerified: React.FC<RequireVerifiedProps> = ({ children }) => {
  const { status, user } = useAuth();

  if (status === 'initializing') {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-8">
        <Spinner size="lg" label="Comprobando verificación institucional..." />
      </div>
    );
  }

  if (user && !user.emailVerified) {
    const verifyUrl = `/verify-email?email=${encodeURIComponent(user.email)}&reason=unverified`;
    return <Navigate to={verifyUrl} replace />;
  }

  return <>{children ?? <Outlet />}</>;
};
