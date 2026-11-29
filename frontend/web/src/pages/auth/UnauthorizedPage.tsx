import React from 'react';
import {
  AlertBanner,
  AuthSplitLayout,
  Button,
  StatusBadge,
} from '../../components';

export interface UnauthorizedPageProps {
  /** Navigation callback for SPA route transitions */
  onNavigate?: (path: string) => void;
  /** Safe fallback destination route */
  returnPath?: string;
}

/**
 * UnauthorizedPage (`/unauthorized`)
 *
 * Restricted access view displayed when an authenticated or unauthenticated user
 * attempts to open a protected route without the required role (e.g., STUDENT
 * trying to access `/admin`) or without completing `@uce.edu.ec` email verification.
 */
export const UnauthorizedPage: React.FC<UnauthorizedPageProps> = ({
  onNavigate,
  returnPath = '/login',
}) => {
  const handleSafeReturn = () => {
    if (onNavigate) {
      onNavigate(returnPath);
    } else {
      window.location.assign(returnPath);
    }
  };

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
            Tu cuenta actual no cuenta con el rol o la verificación institucional requerida para acceder a este módulo.
          </p>
        </div>

        <AlertBanner
          variant="info"
          message="Si necesitas impartir tutorías, recuerda verificar tu correo @uce.edu.ec y activar el Modo Tutor desde tu perfil."
          className="text-left"
        />

        <div className="space-y-3 pt-1">
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            onClick={handleSafeReturn}
          >
            Volver a un lugar seguro
          </Button>
        </div>
      </div>
    </AuthSplitLayout>
  );
};
