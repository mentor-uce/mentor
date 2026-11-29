import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertBanner,
  AuthSplitLayout,
  Button,
  StatusBadge,
} from '../../components';
import { useAuth } from '@/features/identity';

export interface UnauthorizedPageProps {
  /** Optional navigation callback for standalone usage outside React Router */
  onNavigate?: (path: string) => void;
  /** Safe fallback destination route when unauthenticated */
  returnPath?: string;
}

/**
 * UnauthorizedPage (`/unauthorized`)
 *
 * Clean 403 restricted-access view wired to `useAuth()` (MEN-28):
 * - Displays the authenticated user's active role(s) (`STUDENT`, `TUTOR`, `ADMIN`)
 * - Explains clearly why access to the requested module was denied
 * - Offers direct safe navigation back to `/dashboard`, `/profile`, or `/login`
 */
export const UnauthorizedPage: React.FC<UnauthorizedPageProps> = ({
  onNavigate,
  returnPath = '/login',
}) => {
  const routerNavigate = useNavigate();
  const { isAuthenticated, user } = useAuth();

  const navigateTo = (path: string) => {
    if (onNavigate) {
      onNavigate(path);
    } else {
      routerNavigate(path);
    }
  };

  const activeRolesLabel =
    user && user.roles.length > 0 ? user.roles.join(' · ') : 'Sin rol asignado';

  return (
    <AuthSplitLayout
      headline="Acceso protegido por roles"
      subtitle="Mentor valida tu sesión institucional y permisos antes de habilitar vistas administrativas o de tutoría."
    >
      <div className="space-y-6 text-center">
        {/* Lock Shield Icon */}
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-600">
          <svg
            className="h-7 w-7"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </div>

        <div className="space-y-2">
          <StatusBadge variant="error">Acceso denegado · 403</StatusBadge>
          <h1 className="font-heading text-2xl font-bold text-noche">
            No tienes permisos para ver esta sección
          </h1>
          <p className="font-sans text-sm leading-relaxed text-slate-600">
            Esta ruta requiere permisos específicos que tu cuenta actual no posee.
          </p>
        </div>

        {/* Current User Role Card */}
        {isAuthenticated && user && (
          <div className="rounded-2xl bg-hielo p-4 border border-mentor-border text-left space-y-2">
            <span className="mentor-label block">TU ROL ACTUAL EN MENTOR</span>
            <div className="flex flex-wrap items-center gap-2">
              {user.roles.map((role) => (
                <StatusBadge
                  key={role}
                  variant={role === 'ADMIN' ? 'confirmed' : 'info'}
                >
                  {role}
                </StatusBadge>
              ))}
            </div>
            <p className="font-sans text-xs text-slate-600">
              Conectado como <strong>{user.email}</strong> ({activeRolesLabel}).
            </p>
          </div>
        )}

        <AlertBanner
          variant="info"
          message="Si necesitas impartir tutorías, verifica tu correo @uce.edu.ec y activa el Modo Tutor desde tu perfil para sumar el rol TUTOR."
          className="text-left"
        />

        <div className="space-y-3 pt-1">
          {isAuthenticated ? (
            <>
              <Button
                type="button"
                variant="primary"
                size="lg"
                fullWidth
                onClick={() => navigateTo('/dashboard')}
              >
                Volver al panel principal (/dashboard)
              </Button>
              <Button
                type="button"
                variant="outline"
                size="md"
                fullWidth
                onClick={() => navigateTo('/profile')}
              >
                Ir a Mi perfil (/profile)
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => navigateTo(returnPath)}
            >
              Ir a iniciar sesión
            </Button>
          )}
        </div>
      </div>
    </AuthSplitLayout>
  );
};
