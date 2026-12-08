import React, { createContext, useContext, useMemo } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/identity';
import {
  AlertBanner,
  Badge,
  Button,
  Icon,
  SidebarNavigation,
  SidebarNavItem,
  TopNavbar,
} from '@/shared/ui';

/**
 * Context indicating that a child page is already hosted inside
 * `AuthenticatedShellLayout`, preventing duplicate sidebars when reusing views.
 */
export const AuthenticatedShellContext = createContext(false);

export function useIsInsideAuthenticatedShell(): boolean {
  return useContext(AuthenticatedShellContext);
}

/**
 * AuthenticatedShellLayout
 *
 * Private application shell integrating `SidebarNavigation`, `TopNavbar`,
 * and React Router `<Outlet />` over the `hielo` (#EDF5F8) workspace (MEN-27 / MEN-28).
 * Dynamically synchronizes sidebar links based on the authenticated user's roles
 * (`STUDENT`, `TUTOR`, `ADMIN`) and wires logout actions to `useAuth().logout()`.
 */
export const AuthenticatedShellLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, hasRole, logout, logoutErrorMessage } = useAuth();

  const isTutor = hasRole('TUTOR');
  const isAdmin = hasRole('ADMIN');

  const navItems: SidebarNavItem[] = useMemo(() => {
    const items: SidebarNavItem[] = [
      {
        id: 'dashboard',
        label: 'Inicio',
        href: '/dashboard',
        icon: (
          <Icon size={18}>
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </Icon>
        ),
      },
      {
        id: 'search',
        label: 'Buscar tutorías',
        href: '/search',
        icon: (
          <Icon size={18}>
            <circle cx="11" cy="11" r="7" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </Icon>
        ),
      },
      {
        id: 'profile',
        label: 'Mi perfil',
        href: '/profile',
        icon: (
          <Icon size={18}>
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </Icon>
        ),
      },
    ];

    if (isTutor) {
      items.push({
        id: 'tutor',
        label: 'Panel de Tutor',
        href: '/tutor',
        icon: (
          <Icon size={18}>
            <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
            <path d="M6 12v5c3 3 9 3 12 0v-5" />
          </Icon>
        ),
      });
    }

    if (isAdmin) {
      items.push({
        id: 'admin',
        label: 'Administración',
        href: '/admin',
        icon: (
          <Icon size={18}>
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </Icon>
        ),
      });
    }

    return items;
  }, [isTutor, isAdmin]);

  const activeItemId = location.pathname.startsWith('/profile')
    ? 'profile'
    : location.pathname.startsWith('/tutor')
      ? 'tutor'
      : location.pathname.startsWith('/admin')
        ? 'admin'
        : 'dashboard';

  const pageTitle =
    activeItemId === 'profile'
      ? 'Mi perfil'
      : activeItemId === 'tutor'
        ? 'Panel de Tutor'
        : activeItemId === 'admin'
          ? 'Panel Administrativo'
          : 'Panel principal';

  const handleLogout = () => {
    void logout();
  };

  return (
    <AuthenticatedShellContext.Provider value={true}>
      <div className="min-h-screen min-h-dvh flex flex-col desktop:flex-row bg-hielo text-noche">
        <SidebarNavigation
          items={navItems}
          activeItemId={activeItemId}
          user={{
            name: user?.fullName ?? 'Estudiante UCE',
            role: user?.roles.join(' · ') ?? 'STUDENT',
            career: user?.career ?? 'Universidad Central del Ecuador',
          }}
          onNavigate={(item) => navigate(item.href)}
          onLogout={handleLogout}
        />

        <div className="flex flex-1 min-w-0 flex-col">
          <TopNavbar
            title={pageTitle}
            actions={
              <Badge variant="confirmed" showDot>
                {user?.email ?? '@uce.edu.ec'}
              </Badge>
            }
            onLogout={handleLogout}
          />

          <main className="flex-1 p-4 mobile-lg:p-6 tablet:p-8">
            {logoutErrorMessage && (
              <div className="mb-4">
                <AlertBanner
                  variant="error"
                  title="No se pudo cerrar la sesión"
                  message={logoutErrorMessage}
                  action={
                    <Button size="sm" variant="outline" onClick={handleLogout}>
                      Reintentar
                    </Button>
                  }
                />
              </div>
            )}
            <Outlet />
          </main>
        </div>
      </div>
    </AuthenticatedShellContext.Provider>
  );
};
