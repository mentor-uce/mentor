import React, { createContext, useContext } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/identity';
import { Badge, Icon, SidebarNavigation, SidebarNavItem, TopNavbar } from '@/shared/ui';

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
 * Connects both Sidebar and TopNavbar "Cerrar sesión" actions to `useAuth().logout()`.
 */
export const AuthenticatedShellLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const navItems: SidebarNavItem[] = [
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

  const activeItemId = location.pathname.startsWith('/profile')
    ? 'profile'
    : 'dashboard';

  const handleLogout = () => {
    void logout();
  };

  return (
    <AuthenticatedShellContext.Provider value={true}>
      <div className="min-h-screen flex flex-col desktop:flex-row bg-hielo text-noche">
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
            title={activeItemId === 'profile' ? 'Mi perfil' : 'Panel principal'}
            actions={
              <Badge variant="confirmed" showDot>
                {user?.email ?? '@uce.edu.ec'}
              </Badge>
            }
            onLogout={handleLogout}
          />

          <main className="flex-1 p-4 mobile-lg:p-6 tablet:p-8">
            <Outlet />
          </main>
        </div>
      </div>
    </AuthenticatedShellContext.Provider>
  );
};
