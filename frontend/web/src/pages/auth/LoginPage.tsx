import React, { useMemo, useState } from 'react';
import { AlertBanner, AuthSplitLayout, Button, FormInput } from '../../components';
import { isValidUceEmail } from '../../utils/validation';

export interface LoginPageProps {
  /** Navigation callback for SPA route transitions (e.g., to /register) */
  onNavigate?: (path: string) => void;
  /** Optional initial expired-session state (e.g., from ?reason=session_expired) */
  sessionExpired?: boolean;
}

/**
 * LoginPage
 *
 * Implements the Mentor institutional login screen inside `AuthSplitLayout`
 * following the Figma identity design:
 * - Title "Iniciar sesión" & subtitle "Ingresa con tu correo institucional para continuar."
 * - Uppercase tracked fields for `CORREO INSTITUCIONAL` (`@uce.edu.ec`) and `CONTRASEÑA`
 * - Primary Indigo button aligned to the Keycloak OIDC authentication flow
 * - Visual feedback states for invalid credentials, expired sessions, and async loading
 * - Navigation link to `/register`
 */
export const LoginPage: React.FC<LoginPageProps> = ({
  onNavigate,
  sessionExpired: initialSessionExpired,
}) => {
  // Detect expired session query parameter when redirected from protected routes
  const hasExpiredQuery = useMemo(() => {
    if (typeof initialSessionExpired === 'boolean') return initialSessionExpired;
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('reason') === 'session_expired';
  }, [initialSessionExpired]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [authError, setAuthError] = useState<string | undefined>();
  const [isSessionExpired, setIsSessionExpired] = useState<boolean>(hasExpiredQuery);
  const [isLoading, setIsLoading] = useState(false);

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setEmail(value);
    setAuthError(undefined);

    if (value.trim().length > 0 && !isValidUceEmail(value)) {
      setEmailError('Ingresa un correo institucional válido (@uce.edu.ec).');
    } else {
      setEmailError(undefined);
    }
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPassword(e.target.value);
    setAuthError(undefined);
    if (e.target.value.length > 0) {
      setPasswordError(undefined);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAuthError(undefined);
    setIsSessionExpired(false);

    let hasValidationError = false;

    if (!isValidUceEmail(email)) {
      setEmailError('Debes ingresar un correo institucional @uce.edu.ec.');
      hasValidationError = true;
    }

    if (password.trim().length === 0) {
      setPasswordError('Ingresa tu contraseña institucional.');
      hasValidationError = true;
    }

    if (hasValidationError) return;

    // Simulate Keycloak OIDC institutional authentication handshake
    setIsLoading(true);
    window.setTimeout(() => {
      setIsLoading(false);
      // Demo guard: show credential error state if password is "error"
      if (password === 'error') {
        setAuthError(
          'Las credenciales ingresadas no son válidas. Verifica tu correo @uce.edu.ec y contraseña.',
        );
      }
    }, 900);
  };

  const handleRegisterNavigation = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate('/register');
    }
  };

  return (
    <AuthSplitLayout>
      <div className="space-y-6">
        {/* Card Header */}
        <div className="space-y-1.5">
          <h1 className="font-heading text-2xl font-bold text-noche">
            Iniciar sesión
          </h1>
          <p className="font-sans text-sm text-slate-600">
            Ingresa con tu correo institucional para continuar.
          </p>
        </div>

        {/* Expired Session Feedback State */}
        {isSessionExpired && (
          <AlertBanner
            variant="warning"
            title="Sesión expirada"
            message="Tu sesión ha caducado por inactividad. Inicia sesión nuevamente con tu correo @uce.edu.ec."
          />
        )}

        {/* Credential Error Feedback State */}
        {authError && (
          <AlertBanner
            variant="error"
            title="Error de autenticación"
            message={authError}
          />
        )}

        {/* Institutional OIDC Login Form */}
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormInput
            label="CORREO INSTITUCIONAL"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="usuario@uce.edu.ec"
            value={email}
            onChange={handleEmailChange}
            error={emailError}
            disabled={isLoading}
            required
          />

          <FormInput
            label="CONTRASEÑA"
            type="password"
            name="password"
            autoComplete="current-password"
            placeholder="••••••••••••"
            value={password}
            onChange={handlePasswordChange}
            error={passwordError}
            disabled={isLoading}
            required
          />

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={isLoading}
            >
              {isLoading ? 'Conectando con Keycloak UCE...' : 'Iniciar sesión con cuenta UCE'}
            </Button>
          </div>
        </form>

        {/* Link to Student Registration */}
        <div className="border-t border-mentor-border pt-4 text-center">
          <p className="font-sans text-sm text-slate-600">
            ¿No tienes cuenta?{' '}
            <a
              href="/register"
              onClick={handleRegisterNavigation}
              className="font-semibold text-indigo hover:text-indigo-hover hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-cielo rounded"
            >
              Regístrate aquí
            </a>
          </p>
        </div>
      </div>
    </AuthSplitLayout>
  );
};
