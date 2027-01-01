import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { AlertBanner, AuthSplitLayout, Button } from '../../components';
import { sanitizeRedirectPath, useAuth } from '@/features/identity';

export interface LoginPageProps {
  onNavigate?: (path: string) => void;
  sessionExpired?: boolean;
}

/** Single authentication entry: credentials are entered only at Keycloak via PKCE. */
export const LoginPage: React.FC<LoginPageProps> = ({ onNavigate, sessionExpired }) => {
  const { isAuthenticated, status, login } = useAuth();
  const [params] = useSearchParams();
  const attempted = useRef(false);
  const [failed, setFailed] = useState(false);
  const target = sanitizeRedirectPath(params.get('redirect'), '/dashboard');
  const denied = params.get('error') === 'access_denied' || params.get('reason') === 'access_denied';
  const callbackError = Boolean(params.get('error')) || status === 'error';
  const launch = useCallback(async () => {
    setFailed(false);
    try { await login(target); }
    catch { setFailed(true); }
  }, [login, target]);

  useEffect(() => {
    if (status === 'unauthenticated' && !callbackError && !denied && !attempted.current) {
      attempted.current = true;
      void launch();
    }
  }, [status, callbackError, denied, launch]);

  if (isAuthenticated) return <Navigate to={target} replace />;
  const hasError = failed || callbackError || denied;
  return (
    <AuthSplitLayout>
      <div className="space-y-6">
        <h1 className="font-heading text-2xl font-bold text-noche">Iniciar sesión</h1>
        {hasError ? <>
          <AlertBanner variant="error" title={denied ? 'Acceso denegado' : 'No se pudo iniciar sesión'}
            message="La autenticación institucional no se completó. Puedes intentarlo nuevamente." />
          <Button fullWidth onClick={() => void launch()}>Reintentar inicio de sesión</Button>
        </> : <p role="status" className="font-sans text-sm text-slate-600">
          {sessionExpired ? 'Tu sesión ha expirado. ' : ''}Conectando con el acceso institucional seguro…
        </p>}
        <p className="font-sans text-sm text-slate-600">¿No tienes una cuenta?{' '}
          <a href="/register" className="inline-block py-3 -my-3 font-semibold text-indigo hover:underline" onClick={event => {
            if (onNavigate) { event.preventDefault(); onNavigate('/register'); }
          }}>Crear cuenta</a>
        </p>
      </div>
    </AuthSplitLayout>
  );
};
