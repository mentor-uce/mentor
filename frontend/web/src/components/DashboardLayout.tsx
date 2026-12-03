import React, { useState } from 'react';
import { useIsInsideAuthenticatedShell } from '@/layouts/AuthenticatedShellLayout';
import { MentorLogo } from './MentorLogo';

export interface DashboardNavItem {
  /** Unique identifier for the navigation item */
  id: string;
  /** Visible label in the sidebar */
  label: string;
  /** Destination route or anchor */
  href: string;
  /** Optional SVG icon element */
  icon?: React.ReactNode;
}

export interface DashboardUser {
  /** Full name displayed in the bottom user card */
  name: string;
  /** Role label (e.g., Estudiante, Tutor, Administrador) */
  role: string;
  /** Academic career or faculty (e.g., Ingeniería) */
  career?: string;
  /** Optional avatar image URL; falls back to user initials */
  avatarUrl?: string;
}

export interface DashboardLayoutProps {
  /** Navigation items rendered in the `noche` sidebar */
  navItems: DashboardNavItem[];
  /** Currently active item ID (styled with `bg-indigo` pill) */
  activeItemId: string;
  /** Authenticated user profile shown in the bottom sidebar card */
  user: DashboardUser;
  /** Callback triggered when the user clicks "Cerrar sesión" */
  onLogout: () => void;
  /** Optional callback when a navigation item is clicked */
  onNavigate?: (item: DashboardNavItem) => void;
  /** Main dashboard content rendered inside the `hielo` workspace */
  children: React.ReactNode;
}

/**
 * Extracts up to two uppercase initials from a user's full name for the avatar fallback.
 */
function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/**
 * DashboardLayout
 *
 * Private application shell faithfully matching Mentor's Figma dashboards:
 * - Left fixed sidebar in `noche` (#0B1120) with Mentor logo, navigation links
 *   (active pill in `indigo` #5B5CE6), "Cerrar sesión" action, and bottom user card
 *   (avatar, name, role, career).
 * - Responsive collapsible drawer for mobile and tablet viewports (390px, 414px, 768px).
 * - Main workspace area on `hielo` (#EDF5F8) background.
 */
export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  navItems,
  activeItemId,
  user,
  onLogout,
  onNavigate,
  children,
}) => {
  const isInsideShell = useIsInsideAuthenticatedShell();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  if (isInsideShell) {
    return <>{children}</>;
  }

  const handleNavClick = (item: DashboardNavItem) => {
    setIsMobileMenuOpen(false);
    if (onNavigate) {
      onNavigate(item);
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between px-4 py-6">
      {/* Top: Brand Logo + Navigation Links */}
      <div className="space-y-8">
        <div className="px-2">
          <MentorLogo isotypeSize={34} showTagline />
        </div>

        <nav className="space-y-1.5" aria-label="Navegación principal">
          {navItems.map((item) => {
            const isActive = item.id === activeItemId;
            return (
              <a
                key={item.id}
                href={item.href}
                onClick={(e) => {
                  if (onNavigate) {
                    e.preventDefault();
                    handleNavClick(item);
                  }
                }}
                aria-current={isActive ? 'page' : undefined}
                className={[
                  'flex items-center gap-3 rounded-xl px-3.5 py-2.5 font-sans text-sm font-medium transition-colors duration-150',
                  'focus:outline-none focus-visible:ring-2 focus-visible:ring-cielo',
                  isActive
                    ? 'bg-indigo text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white',
                ].join(' ')}
              >
                {item.icon && <span className="shrink-0 opacity-90">{item.icon}</span>}
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>
      </div>

      {/* Bottom: Logout Button + User Identity Card */}
      <div className="space-y-4 pt-6 border-t border-white/10">
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 font-sans text-sm font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cielo"
        >
          <svg
            className="h-4 w-4 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          <span>Cerrar sesión</span>
        </button>

        {/* Bottom User Summary Card */}
        <div className="flex items-center gap-3 rounded-2xl bg-white/5 p-3 border border-white/10">
          {user.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.name}
              className="h-9 w-9 rounded-full object-cover shrink-0"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo/25 font-heading text-xs font-bold text-cielo">
              {getInitials(user.name)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-sans text-sm font-semibold text-white">
              {user.name}
            </p>
            <p className="truncate font-sans text-[11px] text-slate-400">
              {user.career ? `${user.role} · ${user.career}` : user.role}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen min-h-dvh flex flex-col desktop:flex-row bg-hielo text-noche">
      {/* Mobile & Tablet Top Bar (hidden at 1280px+ desktop) */}
      <header className="sticky top-[env(safe-area-inset-top,0px)] z-30 flex items-center justify-between bg-noche px-4 py-3 text-white desktop:hidden">
        <MentorLogo isotypeSize={30} showTagline={false} />
        <button
          type="button"
          onClick={() => setIsMobileMenuOpen((prev) => !prev)}
          aria-expanded={isMobileMenuOpen}
          aria-label={isMobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
          className="rounded-lg p-2 text-slate-200 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-cielo"
        >
          {isMobileMenuOpen ? (
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          ) : (
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          )}
        </button>
      </header>

      {/* Mobile & Tablet Slide-Over Drawer */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex desktop:hidden">
          <div
            className="fixed inset-0 bg-noche/60 backdrop-blur-xs"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 max-w-[80vw] bg-noche text-white shadow-xl pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Desktop Fixed Left Sidebar (1280px+) */}
      <aside className="hidden desktop:block desktop:w-64 desktop:shrink-0 bg-noche text-white">
        <div className="sticky top-0 h-screen overflow-y-auto">
          {sidebarContent}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 p-4 mobile-lg:p-6 tablet:p-8">
        {children}
      </main>
    </div>
  );
};
