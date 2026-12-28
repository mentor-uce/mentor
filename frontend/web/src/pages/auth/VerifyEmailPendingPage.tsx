import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertBanner,
  AuthSplitLayout,
  Button,
  StatusBadge,
} from '../../components';
import { useAuth, useResendVerificationMutation } from '@/features/identity';
import { ApiGatewayError } from '@/services/api';
import { useAppStore } from '@/store';

export interface VerifyEmailPendingPageProps {
  /** Optional navigation callback for standalone usage outside React Router */
  onNavigate?: (path: string) => void;
  /** Optional institutional email override; falls back to `?email=` or `user?.email` */
  email?: string;
  /** Cooldown duration in seconds between verification email resends */
  cooldownSeconds?: number;
}

/**
 * Resolves a clear Spanish error message for resend-verification API failures.
 */
function resolveResendErrorMessage(error: ApiGatewayError): string {
  if (error.statusCode === 429) {
    return 'Has solicitado demasiados correos seguidos. Espera un momento antes de intentar nuevamente.';
  }
  if (error.statusCode === 400) {
    return error.message || 'El correo institucional no es válido o ya fue verificado.';
  }
  if (error.isNetworkError) {
    return 'No se pudo conectar con el servidor para reenviar el correo.';
  }
  return error.message || 'No se pudo reenviar el correo de verificación.';
}

/**
 * VerifyEmailPendingPage (`/verify-email`)
 *
 * Connected to `POST /auth/resend-verification` via `useResendVerificationMutation` (MEN-28):
 * - Reads target `@uce.edu.ec` email from `?email=` query parameter or `useAuth().user?.email`
 * - Enforces a 60-second anti-spam cooldown timer with `isPending` loading state
 * - Displays visual confirmation banners on success and handles 429 / 400 / network errors
 * - Allows authenticated users to sign out or return to `/login`
 */
export const VerifyEmailPendingPage: React.FC<VerifyEmailPendingPageProps> = ({
  onNavigate,
  email: emailProp,
  cooldownSeconds = 60,
}) => {
  const routerNavigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, isAuthenticated, logout } = useAuth();
  const addNotification = useAppStore((state) => state.addNotification);
  const resendMutation = useResendVerificationMutation();

  const targetEmail = useMemo(() => {
    if (emailProp) return emailProp;
    const queryEmail = searchParams.get('email');
    if (queryEmail && queryEmail.trim().length > 0) return queryEmail.trim();
    if (user?.email) return user.email;
    return 'usuario@uce.edu.ec';
  }, [emailProp, searchParams, user?.email]);

  const [resendSuccessMsg, setResendSuccessMsg] = useState<string | null>(null);
  const [resendErrorMsg, setResendErrorMsg] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  // Decrement resend cooldown timer every second while active
  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  const handleResend = () => {
    if (resendMutation.isPending || secondsLeft > 0) return;
    setResendSuccessMsg(null);
    setResendErrorMsg(null);

    resendMutation.mutate(
      { email: targetEmail },
      {
        onSuccess: () => {
          const msg = `Enviamos un nuevo enlace de verificación a ${targetEmail}. Revisa también tu carpeta de correo no deseado.`;
          setResendSuccessMsg(msg);
          setSecondsLeft(cooldownSeconds);
          addNotification({
            type: 'success',
            title: 'Correo reenviado',
            message: `Enlace enviado a ${targetEmail}.`,
          });
        },
        onError: (error) => {
          // The API rejects a second request within 1 minute: keep the button locked
          if (error.statusCode === 429) setSecondsLeft(cooldownSeconds);
          setResendErrorMsg(resolveResendErrorMessage(error));
        },
      },
    );
  };

  const handleSecondaryAction = () => {
    if (isAuthenticated) {
      void logout();
      return;
    }
    if (onNavigate) {
      onNavigate('/login');
    } else {
      routerNavigate('/login');
    }
  };

  return (
    <AuthSplitLayout
      headline="Verifica tu identidad universitaria"
      subtitle="Solo los estudiantes con correo @uce.edu.ec verificado pueden reservar o impartir tutorías en Mentor."
    >
      <div className="space-y-6">
        {/* Status Pill & Heading */}
        <div className="space-y-3">
          <StatusBadge variant="pending" showDot>
            Verificación pendiente
          </StatusBadge>
          <h1 className="font-heading text-2xl font-bold text-noche">
            Revisa tu correo institucional
          </h1>
          <p className="font-sans text-sm leading-relaxed text-slate-600">
            Hemos enviado un enlace de activación a tu dirección universitaria. Haz clic en el enlace para habilitar tu cuenta de estudiante.
          </p>
        </div>

        {/* Highlighted Target Institutional Email Card */}
        <div className="rounded-2xl bg-hielo p-4 border border-mentor-border space-y-1">
          <span className="mentor-label block">CORREO ENVIADO A</span>
          <p className="font-sans text-sm font-semibold text-noche break-all">
            {targetEmail}
          </p>
        </div>

        {/* Shown when RequireVerified redirected here from a protected route */}
        {searchParams.get('reason') === 'unverified' && (
          <AlertBanner
            variant="warning"
            title="Verificación requerida"
            message="Debes verificar tu correo institucional @uce.edu.ec para acceder a esta sección."
          />
        )}

        {/* Confirmation Banner after Resend */}
        {resendSuccessMsg && (
          <AlertBanner
            variant="success"
            title="Correo reenviado"
            message={resendSuccessMsg}
          />
        )}

        {/* API Error Banner (429, 400, network) */}
        {resendErrorMsg && (
          <AlertBanner
            variant="error"
            title="No se pudo reenviar el correo"
            message={resendErrorMsg}
          />
        )}

        {/* Instructions Checklist */}
        <ul className="space-y-2 font-sans text-xs text-slate-600">
          <li className="flex items-start gap-2">
            <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-indigo shrink-0" />
            <span>
              Abre el mensaje con el asunto <strong>"Confirma tu cuenta en Mentor"</strong>.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-indigo shrink-0" />
            <span>El enlace tiene una vigencia limitada por seguridad académica.</span>
          </li>
        </ul>

        {/* Resend & Return/Logout Actions */}
        <div className="space-y-3 pt-1">
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={resendMutation.isPending}
            disabled={secondsLeft > 0}
            onClick={handleResend}
          >
            {resendMutation.isPending
              ? 'Reenviando correo...'
              : secondsLeft > 0
                ? `Reenviar disponible en ${secondsLeft}s`
                : 'Reenviar correo de verificación'}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="md"
            fullWidth
            onClick={handleSecondaryAction}
          >
            {isAuthenticated ? 'Cerrar sesión' : 'Volver al inicio de sesión'}
          </Button>
        </div>
      </div>
    </AuthSplitLayout>
  );
};
