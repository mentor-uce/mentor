import { useCallback, useEffect, useState } from 'react';
import { AlertBanner, AuthSplitLayout, Button } from './components';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';

/**
 * Lightweight SPA router using the browser History API.
 * Supports `/login`, `/register`, `/verify-email`, and defaults `/` to `/login`.
 */
export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/login',
  );

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((to: string) => {
    const url = new URL(to, window.location.origin);
    window.history.pushState({}, '', `${url.pathname}${url.search}`);
    setCurrentPath(url.pathname);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  if (currentPath === '/register') {
    return <RegisterPage onNavigate={navigate} />;
  }

  if (currentPath === '/verify-email') {
    const registeredEmail =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('email')
        : null;

    return (
      <AuthSplitLayout>
        <div className="space-y-5 text-center">
          <h1 className="font-heading text-2xl font-bold text-noche">
            Verifica tu correo institucional
          </h1>
          <AlertBanner
            variant="success"
            title="Registro enviado"
            message={
              registeredEmail
                ? `Enviamos un enlace de verificación a ${registeredEmail}. Revisa tu bandeja de entrada para activar tu cuenta.`
                : 'Enviamos un enlace de verificación a tu correo @uce.edu.ec para activar tu cuenta.'
            }
          />
          <Button variant="primary" fullWidth onClick={() => navigate('/login')}>
            Ir a iniciar sesión
          </Button>
        </div>
      </AuthSplitLayout>
    );
  }

  return <LoginPage onNavigate={navigate} />;
}
