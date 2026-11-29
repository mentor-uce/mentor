import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertBanner,
  AuthSplitLayout,
  Button,
  StatusBadge,
} from '../../components';

export interface VerifyEmailPendingPageProps {
  /** Navigation callback for SPA route transitions */
  onNavigate?: (path: string) => void;
  /** Optional institutional email address override; falls back to `?email=` query param */
  email?: string;
  /** Cooldown duration in seconds between verification email resends */
  cooldownSeconds?: number;
}

/**
 * VerifyEmailPendingPage (`/verify-email`)
 *
 * Displays the pending institutional email verification state after registration
 * or when an unverified `@uce.edu.ec` user signs in:
 * - Highlights the target institutional email inside a subtle `hielo` surface box
 * - Provides clear step-by-step instructions to activate the account
 * - Implements a "Reenviar correo de verificación" primary button with async loading
 *   and an anti-spam cooldown timer
 * - Shows a confirmation banner after resending and a safe action to return to login
 */
export const VerifyEmailPendingPage: React.FC<VerifyEmailPendingPageProps> = ({
  onNavigate,
  email: emailProp,
  cooldownSeconds = 60,
}) => {
  const targetEmail = useMemo(() => {
    if (emailProp) return emailProp;
    if (typeof window === 'undefined') return 'usuario@uce.edu.ec';
    return (
      new URLSearchParams(window.location.search).get('email') ||
      'usuario@uce.edu.ec'
    );
  }, [emailProp]);

  const [isResending, setIsResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);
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
    if (isResending || secondsLeft > 0) return;
    setIsResending(true);
    setResendSuccess(false);

    // Simulate verification email dispatch via identity service
    window.setTimeout(() => {
      setIsResending(false);
      setResendSuccess(true);
      setSecondsLeft(cooldownSeconds);
    }, 800);
  };

  const handleBackToLogin = () => {
    if (onNavigate) {
      onNavigate('/login');
    } else {
      window.location.assign('/login');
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

        {/* Confirmation Banner after Resend */}
        {resendSuccess && (
          <AlertBanner
            variant="success"
            title="Correo reenviado"
            message={`Enviamos un nuevo enlace de verificación a ${targetEmail}. Revisa también tu carpeta de correo no deseado.`}
          />
        )}

        {/* Instructions Checklist */}
        <ul className="space-y-2 font-sans text-xs text-slate-600">
          <li className="flex items-start gap-2">
            <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-indigo shrink-0" />
            <span>Abre el mensaje con el asunto <strong>"Confirma tu cuenta en Mentor"</strong>.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-indigo shrink-0" />
            <span>El enlace tiene una vigencia limitada por seguridad académica.</span>
          </li>
        </ul>

        {/* Resend & Return Actions */}
        <div className="space-y-3 pt-1">
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isResending}
            disabled={secondsLeft > 0}
            onClick={handleResend}
          >
            {isResending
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
            onClick={handleBackToLogin}
          >
            Volver al inicio de sesión
          </Button>
        </div>
      </div>
    </AuthSplitLayout>
  );
};
