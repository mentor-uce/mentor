import React from 'react';
import { MentorLogo } from '@/components/MentorLogo';
import { useAppStore } from '@/store';
import { Icon } from '../atoms';

export interface TopNavbarProps {
  /** Optional page title rendered in the internal top bar */
  title?: string;
  /** Optional quick-action elements (search bar, notification bell, role badge) */
  actions?: React.ReactNode;
}

/**
 * TopNavbar (Organism)
 *
 * Internal authenticated header providing a mobile hamburger toggle connected
 * to `useAppStore.toggleSidebar` and a flexible quick-actions slot (MEN-27).
 */
export const TopNavbar: React.FC<TopNavbarProps> = ({ title, actions }) => {
  const isMobileSidebarOpen = useAppStore((state) => state.isMobileSidebarOpen);
  const toggleSidebar = useAppStore((state) => state.toggleSidebar);

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-mentor-border bg-white/95 px-4 py-3 backdrop-blur-md mobile-lg:px-6 tablet:px-8">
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

        <div className="desktop:hidden">
          <MentorLogo isotypeSize={28} showTagline={false} />
        </div>

        {title && (
          <h2 className="hidden desktop:block font-heading text-lg font-bold text-noche">
            {title}
          </h2>
        )}
      </div>

      {actions && <div className="flex items-center gap-3">{actions}</div>}
    </header>
  );
};
