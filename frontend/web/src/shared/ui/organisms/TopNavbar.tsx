import React from 'react';
import { MentorLogo } from '@/components/MentorLogo';
import { useAppStore } from '@/store';
import { Icon } from '../atoms';

export interface TopNavbarProps {
  /** Optional page title rendered in the internal top bar */
  title?: string;
  /** Optional quick-action elements (search bar, notification bell, role badge) */
  actions?: React.ReactNode;
  /** Optional logout callback connected to `useAuth().logout()` */
  onLogout?: () => void;
}

/**
 * TopNavbar (Organism)
 *
 * Internal authenticated header providing a mobile hamburger toggle connected
 * to `useAppStore.toggleSidebar`, a quick-actions slot, and an optional
 * "Cerrar sesión" action wired to Keycloak OIDC logout (MEN-27 / MEN-28).
 */
export const TopNavbar: React.FC<TopNavbarProps> = ({
  title,
  actions,
  onLogout,
}) => {
  const isMobileSidebarOpen = useAppStore((state) => state.isMobileSidebarOpen);
  const toggleSidebar = useAppStore((state) => state.toggleSidebar);

  return (
    <header className="sticky top-[env(safe-area-inset-top,0px)] z-30 flex items-center justify-between gap-2 mobile-lg:gap-4 border-b border-mentor-border bg-white/95 px-4 py-3 backdrop-blur-md mobile-lg:px-6 tablet:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-expanded={isMobileSidebarOpen}
          aria-label={isMobileSidebarOpen ? 'Cerrar menú lateral' : 'Abrir menú lateral'}
          className="rounded-lg p-2 text-noche hover:bg-hielo focus:outline-none focus-visible:ring-2 focus-visible:ring-cielo desktop:hidden"
        >
          <Icon size={22}>
            {isMobileSidebarOpen ? (
              <>
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </>
            ) : (
              <>
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </>
            )}
          </Icon>
        </button>

        {/* The logo is white, so it needs the dark brand background on this white bar. */}
        <div className="rounded-lg bg-noche px-2.5 py-1.5 desktop:hidden">
          <MentorLogo isotypeSize={28} showTagline={false} />
        </div>

        {title && (
          <h2 className="hidden desktop:block font-heading text-lg font-bold text-noche">
            {title}
          </h2>
        )}
      </div>

      <div className="flex items-center gap-3">
        {actions}
        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            aria-label="Cerrar sesión"
            className="inline-flex items-center gap-1.5 rounded-btn border border-mentor-border px-3 py-1.5 font-sans text-xs font-semibold text-noche transition-colors hover:bg-hielo focus:outline-none focus-visible:ring-2 focus-visible:ring-cielo"
          >
            <Icon size={14}>
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </Icon>
            {/* Icon only on mobile so the bar fits in 390px (MEN-116); the drawer also has the action. */}
            <span className="hidden tablet:inline">Cerrar sesión</span>
          </button>
        )}
      </div>
    </header>
  );
};
