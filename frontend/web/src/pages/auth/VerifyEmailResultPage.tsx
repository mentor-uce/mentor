import React, { useMemo } from 'react';
import {
  AlertBanner,
  AuthSplitLayout,
  Button,
  StatusBadge,
} from '../../components';

export type VerificationCallbackStatus = 'success' | 'expired' | 'invalid';

export interface VerifyEmailResultPageProps {
  /** Navigation callback for SPA route transitions */
  onNavigate?: (path: string) => void;
  /** Optional explicit callback status; defaults to `?status=` query parameter */
  status?: VerificationCallbackStatus;
}

/**
 * VerifyEmailResultPage (`/verify-email/callback`)
 *
 * Handles the visual feedback states when a user returns from the
 * institutional email verification link:
 * - `success`: Renders a turquoise verification icon, "¡Correo institucional verificado!"
 *   heading, and primary button to enter the profile/dashboard.
 * - `expired` | `invalid`: Displays an error AlertBanner explaining that the token
 *   expired or is invalid, with a direct CTA to request a new verification email.
 */
export const VerifyEmailResultPage: React.FC<VerifyEmailResultPageProps> = ({
  onNavigate,
  status: statusProp,
}) => {
  const resolvedStatus: VerificationCallbackStatus = useMemo(() => {
    if (statusProp) return statusProp;
    if (typeof window === 'undefined') return 'success';
    const param = new URLSearchParams(window.location.search).get('status');
    if (param === 'expired' || param === 'invalid') return param;
    return 'success';
  }, [statusProp]);

  const emailParam = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('email');
  }, []);

  const navigateTo = (path: string) => {
    if (onNavigate) {
      onNavigate(path);
    } else {
      window.location.assign(path);
    }
  };

  if (resolvedStatus === 'success') {
    return (
      <AuthSplitLayout>
        <div className="space-y-6 text-center">
          {/* Turquoise Success Icon */}
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-turquesa-soft text-turquesa-profundo">
            <svg
              className="h-8 w-8"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>

          <div className="space-y-2">
            <StatusBadge variant="confirmed" showDot>
              Cuenta verificada
            </StatusBadge>
            <h1 className="font-heading text-2xl font-bold text-noche">
              ¡Correo institucional verificado!
            </h1>
            <p className="font-sans text-sm leading-relaxed text-slate-600">
              Tu pertenencia a la Universidad Central del Ecuador ha sido confirmada. Ya puedes acceder a tu perfil y reservar tutorías entre pares.
            </p>
          </div>

          {/* Info summary card in hielo */}
          <div className="rounded-2xl bg-hielo p-4 border border-mentor-border text-left space-y-1">
            <span className="mentor-label block">ESTADO DE LA CUENTA</span>
            <p className="font-sans text-sm font-semibold text-turquesa-profundo">
              Estudiante activo (@uce.edu.ec)
            </p>
          </div>

          <div className="space-y-3 pt-1">
            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => navigateTo('/profile')}
            >
              Ir a mi perfil / panel
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="md"
              fullWidth
              onClick={() => navigateTo('/login')}
            >
              Volver a iniciar sesión
            </Button>
          </div>
        </div>
      </AuthSplitLayout>
    );
  }

  // Expired or invalid verification token state
  const isExpired = resolvedStatus === 'expired';

  return (
    <AuthSplitLayout>
      <div className="space-y-6">
        <div className="space-y-3">
          <StatusBadge variant="error" showDot>
            {isExpired ? 'Enlace expirado' : 'Enlace inválido'}
          </StatusBadge>
          <h1 className="font-heading text-2xl font-bold text-noche">
            No pudimos verificar tu correo
          </h1>
        </div>

        <AlertBanner
          variant="error"
          title={isExpired ? 'El enlace de verificación ha caducado' : 'Token de verificación inválido'}
          message={
            isExpired
              ? 'Por seguridad, los enlaces de verificación expiran después de un tiempo límite. Solicita un nuevo correo para completar tu registro.'
              : 'El enlace utilizado no es válido o ya fue usado anteriormente. Solicita un nuevo correo de verificación.'
          }
        />

        <div className="space-y-3 pt-1">
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            onClick={() =>
              navigateTo(
                emailParam
                  ? `/verify-email?email=${encodeURIComponent(emailParam)}`
                  : '/verify-email',
              )
            }
          >
            Solicitar nuevo correo de verificación
          </Button>

          <Button
            type="button"
            variant="outline"
            size="md"
            fullWidth
            onClick={() => navigateTo('/login')}
          >
            Volver al inicio de sesión
          </Button>
        </div>
      </div>
    </AuthSplitLayout>
  );
};
