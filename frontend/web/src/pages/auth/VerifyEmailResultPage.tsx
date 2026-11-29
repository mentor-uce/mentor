import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertBanner,
  AuthSplitLayout,
  Button,
  StatusBadge,
} from '../../components';
import { useAuth, useResendVerificationMutation } from '@/features/identity';
import { useAppStore } from '@/store';

export type VerificationCallbackStatus = 'success' | 'expired' | 'invalid';

export interface VerifyEmailResultPageProps {
  /** Optional navigation callback for standalone usage outside React Router */
  onNavigate?: (path: string) => void;
  /** Optional explicit callback status; defaults to `?status=` query parameter */
  status?: VerificationCallbackStatus;
}

/**
 * VerifyEmailResultPage (`/verify-email/callback`)
 *
 * Handles verification callback outcomes from `?status=success|expired|invalid` (MEN-28):
 * - `success`: Refreshes active OIDC session if logged in, displays turquoise
 *   confirmation state, and routes directly to `/dashboard` or `/login`.
 * - `expired` / `invalid`: Displays token error state and allows direct resend via
 *   `useResendVerificationMutation` when email is known, or redirects to `/verify-email`.
 */
export const VerifyEmailResultPage: React.FC<VerifyEmailResultPageProps> = ({
  onNavigate,
  status: statusProp,
}) => {
  const routerNavigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, user, refreshSession } = useAuth();
  const addNotification = useAppStore((state) => state.addNotification);
  const resendMutation = useResendVerificationMutation();

  const [resendSuccess, setResendSuccess] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);

  const resolvedStatus: VerificationCallbackStatus = useMemo(() => {
    if (statusProp) return statusProp;
    const param = searchParams.get('status')?.toLowerCase();
    if (param === 'expired' || param === 'invalid') return param;
    return 'success';
  }, [statusProp, searchParams]);

  const targetEmail = useMemo(() => {
    return searchParams.get('email')?.trim() || user?.email || null;
  }, [searchParams, user?.email]);

  // Refresh in-memory session claims when verification succeeds for an active session
  useEffect(() => {
    if (resolvedStatus === 'success' && isAuthenticated) {
      void refreshSession();
    }
  }, [resolvedStatus, isAuthenticated, refreshSession]);

  const navigateTo = (path: string) => {
    if (onNavigate) {
      onNavigate(path);
    } else {
      routerNavigate(path);
    }
  };

  const handleRequestNewVerification = () => {
    if (!targetEmail) {
      navigateTo('/verify-email');
      return;
    }

    setResendSuccess(false);
    setResendError(null);

    resendMutation.mutate(
      { email: targetEmail },
      {
        onSuccess: () => {
          setResendSuccess(true);
          addNotification({
            type: 'success',
            title: 'Correo reenviado',
            message: `Enviamos un nuevo enlace de verificación a ${targetEmail}.`,
          });
        },
        onError: (err) => {
          setResendError(
            err.statusCode === 429
              ? 'Demasiados intentos. Espera unos segundos antes de volver a solicitarlo.'
              : err.message || 'No se pudo solicitar un nuevo correo de verificación.',
          );
        },
      },
    );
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
              Tu pertenencia a la Universidad Central del Ecuador ha sido confirmada. Ya puedes acceder a Mentor y comenzar tus tutorías entre pares.
            </p>
          </div>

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
              onClick={() => navigateTo(isAuthenticated ? '/dashboard' : '/login')}
            >
              {isAuthenticated ? 'Ir al panel principal' : 'Ir a iniciar sesión'}
            </Button>
            {isAuthenticated && (
              <Button
                type="button"
                variant="outline"
                size="md"
                fullWidth
                onClick={() => navigateTo('/profile')}
              >
                Ver mi perfil
              </Button>
            )}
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
          title={
            isExpired
              ? 'El enlace de verificación ha caducado'
              : 'Token de verificación inválido'
          }
          message={
            isExpired
              ? 'Por seguridad, los enlaces de verificación expiran después de un tiempo límite. Solicita un nuevo correo para completar tu registro.'
              : 'El enlace utilizado no es válido o ya fue usado anteriormente. Solicita un nuevo correo de verificación.'
          }
        />

        {resendSuccess && targetEmail && (
          <AlertBanner
            variant="success"
            title="Nuevo enlace enviado"
            message={`Revisa la bandeja de entrada de ${targetEmail}.`}
          />
        )}

        {resendError && (
          <AlertBanner variant="error" message={resendError} />
        )}

        <div className="space-y-3 pt-1">
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={resendMutation.isPending}
            onClick={handleRequestNewVerification}
          >
            {resendMutation.isPending
              ? 'Enviando nuevo enlace...'
              : 'Solicitar nuevo correo de verificación'}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="md"
            fullWidth
            onClick={() => navigateTo(isAuthenticated ? '/dashboard' : '/login')}
          >
            {isAuthenticated ? 'Ir al panel principal' : 'Volver al inicio de sesión'}
          </Button>
        </div>
      </div>
    </AuthSplitLayout>
  );
};
