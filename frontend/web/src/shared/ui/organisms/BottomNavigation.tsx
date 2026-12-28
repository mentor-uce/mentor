import React from 'react';
import type { SidebarNavItem } from './SidebarNavigation';

export interface BottomNavigationProps {
  /** Same items as the sidebar; `shortLabel` is shown when present so five items fit in 390px. */
  items: SidebarNavItem[];
  /** Active item ID, highlighted in `indigo`. */
  activeItemId: string;
  /** Callback invoked when a navigation item is selected. */
  onNavigate?: (item: SidebarNavItem) => void;
}

/**
 * BottomNavigation (Organism)
 *
 * Tab bar fixed to the bottom of the screen on mobile (below the 768px `tablet` breakpoint),
 * the layout of the Android app. It pads itself with the bottom and side safe-area insets so
 * it never sits under the system gesture bar or a notch, and it is hidden from `tablet` up,
 * where the top bar and the sidebar take over (MEN-116).
 */
export const BottomNavigation: React.FC<BottomNavigationProps> = ({
  items,
  activeItemId,
  onNavigate,
}) => (
  <nav
    aria-label="Navegación inferior"
    className="fixed inset-x-0 bottom-0 z-30 border-t border-mentor-border bg-white/95 pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)] backdrop-blur-md tablet:hidden"
  >
    {/* Each item keeps a readable width; with the tutor items the bar scrolls sideways. */}
    <ul className="mx-auto flex max-w-md items-stretch overflow-x-auto">
      {items.map((item) => {
        const isActive = item.id === activeItemId;
        return (
          <li key={item.id} className="min-w-[4.25rem] flex-1">
            <a
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              onClick={(e) => {
                if (onNavigate) {
                  e.preventDefault();
                  onNavigate(item);
                }
              }}
              className={[
                'flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1.5 font-sans text-[11px] font-semibold transition-colors',
                'focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cielo',
                isActive ? 'text-indigo' : 'text-slate-500 hover:text-noche',
              ].join(' ')}
            >
              {item.icon && <span aria-hidden="true">{item.icon}</span>}
              <span className="max-w-full truncate">{item.shortLabel ?? item.label}</span>
            </a>
          </li>
        );
      })}
    </ul>
  </nav>
);
