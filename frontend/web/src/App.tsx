import { useCallback, useEffect, useState } from 'react';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { UnauthorizedPage } from './pages/auth/UnauthorizedPage';
import { VerifyEmailPendingPage } from './pages/auth/VerifyEmailPendingPage';
import { VerifyEmailResultPage } from './pages/auth/VerifyEmailResultPage';
import { ProfilePage } from './pages/profile/ProfilePage';

/**
 * Lightweight SPA router using the browser History API.
 * Connects all identity and profile routes:
 * - `/login` (default)
 * - `/register`
 * - `/verify-email`
 * - `/verify-email/callback`
 * - `/profile`
 * - `/unauthorized`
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
    window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`);
    setCurrentPath(url.pathname);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  switch (currentPath) {
    case '/register':
      return <RegisterPage onNavigate={navigate} />;
    case '/verify-email':
      return <VerifyEmailPendingPage onNavigate={navigate} />;
    case '/verify-email/callback':
      return <VerifyEmailResultPage onNavigate={navigate} />;
    case '/profile':
      return <ProfilePage onNavigate={navigate} />;
    case '/unauthorized':
      return <UnauthorizedPage onNavigate={navigate} />;
    case '/login':
    default:
      return <LoginPage onNavigate={navigate} />;
  }
}
