import React, { createContext, useContext } from 'react';
import { Outlet } from 'react-router-dom';
import { runtimeConfig } from '@/config';
import { MentorLogo } from '@/components/MentorLogo';
import { Icon } from '@/shared/ui';

/**
 * Context indicating that a child view is already hosted inside `PublicAuthLayout`,
 * preventing nested `AuthSplitLayout` wrappers from duplicating the split panel.
 */
export const PublicAuthLayoutContext = createContext(false);

export function useIsInsidePublicAuthLayout(): boolean {
  return useContext(PublicAuthLayoutContext);
}

export interface PublicAuthLayoutProps {
  /** Optional custom headline on the left `noche` panel */
  headline?: string;
  /** Optional custom subtitle on the left `noche` panel */
  subtitle?: string;
  /** Optional children when used outside React Router `<Outlet />` */
  children?: React.ReactNode;
}

/**
 * PublicAuthLayout
 *
 * Responsive split-screen layout for public identity routes (MEN-27):
 * - Desktop (`1280px+`): Dark `noche` (#0B1120) left panel with Mentor logo,
 *   return link to `runtimeConfig.landingUrl`, and value proposition; right
 *   panel in `hielo` (#EDF5F8) with a centered white `rounded-3xl` card.
 * - Mobile & Tablet (`390px`, `414px`, `768px`): Collapses into a single column
 *   with a compact `noche` header and centered card below.
 */
export const PublicAuthLayout: React.FC<PublicAuthLayoutProps> = ({
  headline = 'Aprende con compañeros verificados',
  subtitle = 'Reserva tutorías, paga de forma segura y libera el pago solo cuando la sesión termina.',
  children,
}) => {
  return (
    <PublicAuthLayoutContext.Provider value={true}>
      <div className="min-h-screen min-h-dvh w-full flex flex-col desktop:grid desktop:grid-cols-12 bg-hielo">
        {/* Left Brand Panel (Desktop split) / Compact Header (Mobile & Tablet) */}
        <aside className="bg-noche text-white desktop:col-span-5 flex flex-col justify-between px-6 py-5 desktop:p-12">
          <div className="flex items-center justify-between gap-4">
            <MentorLogo isotypeSize={38} showTagline />
            <a
              href={runtimeConfig.landingUrl}
              className="inline-flex items-center gap-1.5 rounded-btn border border-white/20 px-3 py-1.5 font-sans text-xs font-semibold text-white transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-cielo"
            >
              <Icon size={14}>
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </Icon>
              <span>Volver al inicio</span>
            </a>
          </div>

          <div className="hidden desktop:block max-w-md space-y-3 pt-12">
            <h2 className="font-heading text-3xl font-bold leading-tight text-white">
              {headline}
            </h2>
            <p className="font-sans text-sm leading-relaxed text-slate-300">
              {subtitle}
            </p>
          </div>
        </aside>

        {/* Right Content Panel with Centered White Card */}
        <main className="flex-1 desktop:col-span-7 flex items-center justify-center p-4 mobile-lg:p-6 tablet:p-10 bg-hielo">
          <div className="w-full max-w-[440px] rounded-3xl bg-white p-6 mobile-lg:p-8 tablet:p-10 shadow-card border border-mentor-border">
            {children ?? <Outlet />}
          </div>
        </main>
      </div>
    </PublicAuthLayoutContext.Provider>
  );
};
