import React, { createContext, useContext, useMemo } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/identity';
import {
  AlertBanner,
  Badge,
  BottomNavigation,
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

/** Sidebar / bottom bar item highlighted for each route prefix (first match wins). */
const ROUTE_ITEMS: ReadonlyArray<readonly [prefix: string, itemId: string]> = [
  ['/profile', 'profile'],
  ['/search', 'search'],
  ['/bookings', 'bookings'],
  ['/tutor/bookings', 'tutor-bookings'],
  ['/tutor/services', 'tutor-services'],
  ['/tutor/schedule', 'tutor-schedule'],
  ['/tutor', 'tutor'],
  ['/admin', 'admin'],
];

const PAGE_TITLES: Record<string, string> = {
  profile: 'Mi perfil',
  search: 'Buscar tutorías',
  bookings: 'Mis reservas',
  'tutor-bookings': 'Solicitudes de tutoría',
  'tutor-services': 'Mis servicios',
  'tutor-schedule': 'Mi horario',
  tutor: 'Panel de Tutor',
  admin: 'Panel Administrativo',
};

function activeItemFor(pathname: string): string {
  return ROUTE_ITEMS.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? 'dashboard';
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
        shortLabel: 'Inicio',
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
        shortLabel: 'Buscar',
        href: '/search',
        icon: (
          <Icon size={18}>
            <circle cx="11" cy="11" r="7" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </Icon>
        ),
      },

      {
        id: 'bookings',
        label: 'Mis reservas',
        shortLabel: 'Reservas',
        href: '/bookings',
        icon: (
          <Icon size={18}>
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
            <polyline points="9 16 11 18 15 14" />
          </Icon>
        ),
      },

      {
        id: 'profile',
        label: 'Mi perfil',
        shortLabel: 'Perfil',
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
      items.push(
        {
          id: 'tutor-bookings',
          label: 'Solicitudes',
          shortLabel: 'Solicitudes',
          href: '/tutor/bookings',
          icon: (
            <Icon size={18}>
              <path d="M22 12h-6l-2 3h-4l-2-3H2" />
              <path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
            </Icon>
          ),
        },
        {
          id: 'tutor-services',
          label: 'Mis servicios',
          shortLabel: 'Servicios',
          href: '/tutor/services',
          icon: (
            <Icon size={18}>
              <line x1="8" y1="6" x2="21" y2="6" />
              <line x1="8" y1="12" x2="21" y2="12" />
              <line x1="8" y1="18" x2="21" y2="18" />
              <line x1="3" y1="6" x2="3.01" y2="6" />
              <line x1="3" y1="12" x2="3.01" y2="12" />
              <line x1="3" y1="18" x2="3.01" y2="18" />
            </Icon>
          ),
        },
        {
          id: 'tutor-schedule',
          label: 'Mi horario',
          shortLabel: 'Horario',
          href: '/tutor/schedule',
          icon: (
            <Icon size={18}>
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </Icon>
          ),
        },
      );
      items.push({
        id: 'tutor',
        label: 'Panel de Tutor',
        shortLabel: 'Tutor',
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
        shortLabel: 'Admin',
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

  const activeItemId = activeItemFor(location.pathname);
  const pageTitle = PAGE_TITLES[activeItemId] ?? 'Panel principal';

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
              <Badge variant="confirmed" showDot className="hidden tablet:inline-flex">
                {user?.email ?? '@uce.edu.ec'}
              </Badge>
            }
            onLogout={handleLogout}
          />

          {/* Bottom padding keeps the last content row clear of the mobile bottom bar (MEN-116). */}
          <main className="flex-1 p-4 pb-20 mobile-lg:p-6 mobile-lg:pb-24 tablet:p-8">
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

        <BottomNavigation
          items={navItems}
          activeItemId={activeItemId}
          onNavigate={(item) => navigate(item.href)}
        />
      </div>
    </AuthenticatedShellContext.Provider>
  );
};
