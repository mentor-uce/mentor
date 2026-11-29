import React, { useEffect, useMemo, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { AlertBanner, AuthSplitLayout, Button, FormInput } from '../../components';
import { sanitizeRedirectPath, useAuth } from '@/features/identity';
import { isValidUceEmail } from '../../utils/validation';

export interface LoginPageProps {
  /** Navigation callback for SPA route transitions (e.g., to /register) */
  onNavigate?: (path: string) => void;
  /** Optional initial expired-session state override */
  sessionExpired?: boolean;
}

/**
 * Resolves a clear Spanish feedback message for Keycloak or session error codes.
 */
function resolveAuthErrorBanner(
  reasonParam: string | null,
  errorParam: string | null,
  storeError: string | null,
): { variant: 'warning' | 'error'; title: string; message: string } | null {
  const code = (reasonParam || errorParam || '').toLowerCase();

  if (code === 'session_expired') {
    return {
      variant: 'warning',
      title: 'Sesión expirada',
      message: 'Tu sesión ha expirado. Inicia sesión nuevamente.',
    };
  }

  if (code === 'access_denied') {
    return {
      variant: 'error',
      title: 'Acceso denegado',
      message:
        'Se denegó el acceso durante la autenticación institucional. Verifica tus permisos con tu cuenta @uce.edu.ec.',
    };
  }

  if (code === 'auth_failed' || storeError) {
    return {
      variant: 'error',
      title: 'Error de autenticación',
      message: storeError || 'No se pudo completar la autenticación con Keycloak.',
    };
  }

  return null;
}

/**
 * LoginPage (`/login`)
 *
 * Implements the Mentor institutional login screen inside `PublicAuthLayout` /
 * `AuthSplitLayout`, connected to the real Keycloak OIDC + PKCE flow via `useAuth()` (MEN-28):
 * - Automatically redirects already-authenticated users to the sanitized `?redirect=` target
 * - Launches `login(safeRedirectTarget)` when clicking "Iniciar sesión con cuenta UCE"
 * - Renders clear Spanish `AlertBanner` messages for `session_expired`, `auth_failed`,
 *   and `access_denied` states
 */
export const LoginPage: React.FC<LoginPageProps> = ({
  onNavigate,
  sessionExpired: initialSessionExpired,
}) => {
  const { isAuthenticated, status, errorMessage, login } = useAuth();
  const [searchParams] = useSearchParams();

  const safeRedirectTarget = useMemo(
    () => sanitizeRedirectPath(searchParams.get('redirect'), '/dashboard'),
    [searchParams],
  );

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [localAuthError, setLocalAuthError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const reasonParam = initialSessionExpired
    ? 'session_expired'
    : searchParams.get('reason');
  const errorParam = searchParams.get('error');

  const bannerInfo = useMemo(
    () =>
      resolveAuthErrorBanner(
        reasonParam,
        errorParam,
        status === 'error' ? errorMessage : null,
      ),
    [reasonParam, errorParam, status, errorMessage],
  );

  // Clean local loading state if component unmounts or Keycloak returns an error
  useEffect(() => {
    if (status === 'error') {
      setIsSubmitting(false);
    }
  }, [status]);

  // Redirect already-authenticated users to their sanitized destination
  if (isAuthenticated) {
    return <Navigate to={safeRedirectTarget} replace />;
  }

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setEmail(value);
    setLocalAuthError(undefined);

    if (value.trim().length > 0 && !isValidUceEmail(value)) {
      setEmailError('Ingresa un correo institucional válido (@uce.edu.ec).');
    } else {
      setEmailError(undefined);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLocalAuthError(undefined);

    // Optional pre-check when user types an email in the institutional field
    if (email.trim().length > 0 && !isValidUceEmail(email)) {
      setEmailError('Debes ingresar un correo institucional @uce.edu.ec.');
      return;
    }

    setIsSubmitting(true);
    try {
      await login(safeRedirectTarget);
    } catch {
      setIsSubmitting(false);
      setLocalAuthError('No se pudo completar la autenticación con Keycloak.');
    }
  };

  const handleRegisterNavigation = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate('/register');
    }
  };

  const isLoading = isSubmitting || status === 'initializing';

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

        {/* Keycloak / Session Feedback Banner */}
        {bannerInfo && (
          <AlertBanner
            variant={bannerInfo.variant}
            title={bannerInfo.title}
            message={bannerInfo.message}
          />
        )}

        {/* Local OIDC Launch Error Banner */}
        {localAuthError && (
          <AlertBanner
            variant="error"
            title="Error de autenticación"
            message={localAuthError}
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
            disabled={isSubmitting}
          />

          <FormInput
            label="CONTRASEÑA"
            type="password"
            name="password"
            autoComplete="current-password"
            placeholder="••••••••••••"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setLocalAuthError(undefined);
            }}
            disabled={isSubmitting}
          />

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={isLoading}
            >
              {isLoading
                ? 'Conectando con Keycloak UCE...'
                : 'Iniciar sesión con cuenta UCE'}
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
