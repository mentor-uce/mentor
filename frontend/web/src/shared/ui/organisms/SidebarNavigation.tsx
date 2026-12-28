import React from 'react';
import { MentorLogo } from '@/components/MentorLogo';
import { useAppStore } from '@/store';
import { Avatar, Icon } from '../atoms';

export interface SidebarNavItem {
  /** Unique navigation item identifier */
  id: string;
  /** Visible navigation label */
  label: string;
  /** Shorter label for the mobile bottom bar; falls back to `label`. */
  shortLabel?: string;
  /** Target route path */
  href: string;
  /** Optional SVG icon element */
  icon?: React.ReactNode;
}

export interface SidebarUserAccount {
  /** Full name displayed in the bottom account card */
  name: string;
  /** Active role label (e.g., Estudiante, Tutor, Administrador) */
  role: string;
  /** Optional career or faculty subtitle */
  career?: string;
  /** Optional profile image URL */
  avatarUrl?: string;
}

export interface SidebarNavigationProps {
  /** Navigation links rendered in the dark `noche` sidebar */
  items: SidebarNavItem[];
  /** Active item ID highlighted with an `indigo` pill */
  activeItemId: string;
  /** Authenticated user account shown at the bottom of the sidebar */
  user: SidebarUserAccount;
  /** Callback invoked when a navigation item is selected */
  onNavigate?: (item: SidebarNavItem) => void;
  /** Callback invoked when the user clicks "Cerrar sesión" */
  onLogout: () => void;
}

/**
 * SidebarNavigation (Organism)
 *
 * Dark (`noche`) sidebar navigation with active `indigo` pill state, bottom
 * account summary card using the `Avatar` atom, logout action, and collapsible
 * mobile/tablet drawer synchronized with `useAppStore.isMobileSidebarOpen` (MEN-27).
 */
export const SidebarNavigation: React.FC<SidebarNavigationProps> = ({
  items,
  activeItemId,
  user,
  onNavigate,
  onLogout,
}) => {
  const isMobileSidebarOpen = useAppStore((state) => state.isMobileSidebarOpen);
  const closeSidebar = useAppStore((state) => state.closeSidebar);

  const handleItemClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    item: SidebarNavItem,
  ) => {
    closeSidebar();
    if (onNavigate) {
      e.preventDefault();
      onNavigate(item);
    }
  };

  const sidebarBody = (
    <div className="flex min-h-full flex-col justify-between px-4 py-6">
      <div className="space-y-8">
        <div className="px-2">
          <MentorLogo isotypeSize={34} showTagline />
        </div>

        <nav className="space-y-1.5" aria-label="Navegación principal">
          {items.map((item) => {
            const isActive = item.id === activeItemId;
            return (
              <a
                key={item.id}
                href={item.href}
                onClick={(e) => handleItemClick(e, item)}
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

      {/* Bottom Account Section */}
      <div className="space-y-4 border-t border-white/10 pt-6">
        <button
          type="button"
          onClick={() => {
            closeSidebar();
            onLogout();
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 font-sans text-sm font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cielo"
        >
          <Icon size={16}>
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </Icon>
          <span>Cerrar sesión</span>
        </button>

        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
          <Avatar name={user.name} src={user.avatarUrl} size="sm" />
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
    <>
      {/* Collapsible Mobile/Tablet Drawer */}
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-40 flex desktop:hidden">
          <div
            className="fixed inset-0 bg-noche/60 backdrop-blur-xs"
            onClick={closeSidebar}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 max-w-[80vw] overflow-y-auto bg-noche text-white shadow-xl pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
            {sidebarBody}
          </aside>
        </div>
      )}

      {/* Fixed Desktop Sidebar (1280px+) */}
      <aside className="hidden desktop:block desktop:w-64 desktop:shrink-0 bg-noche text-white">
        <div className="sticky top-0 h-screen overflow-y-auto">
          {sidebarBody}
        </div>
      </aside>
    </>
  );
};
