import React from 'react';
import { useIsInsidePublicAuthLayout } from '@/layouts/PublicAuthLayout';
import { MentorLogo } from './MentorLogo';

export interface AuthSplitLayoutProps {
  /** Form or identity content rendered inside the centered white rounded card */
  children: React.ReactNode;
  /** Optional custom headline on the dark left panel */
  headline?: string;
  /** Optional custom subtitle on the dark left panel */
  subtitle?: string;
}

/**
 * AuthSplitLayout
 *
 * Responsive authentication layout matching Mentor's Figma Login & Registration screens:
 * - Desktop (`desktop:` / 1280px+): Split-screen with a dark `noche` (#0B1120) left brand panel
 *   (Mentor logo + tagline at top, value proposition at bottom) and a `hielo` (#EDF5F8) right
 *   panel containing a centered white `rounded-3xl` card with soft elevation.
 * - Mobile & Tablet (390px, 414px, 768px): Collapses gracefully into a single-column layout
 *   with a compact `noche` top header and the white card centered below.
 */
export const AuthSplitLayout: React.FC<AuthSplitLayoutProps> = ({
  children,
  headline = 'Aprende con compañeros verificados',
  subtitle = 'Reserva tutorías, paga de forma segura y libera el pago solo cuando la sesión termina.',
}) => {
  const isInsidePublicLayout = useIsInsidePublicAuthLayout();

  if (isInsidePublicLayout) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen min-h-dvh w-full flex flex-col desktop:grid desktop:grid-cols-12 bg-hielo">
      {/* Left Brand Panel (Desktop split) / Compact Header (Mobile & Tablet) */}
      <aside className="bg-noche text-white desktop:col-span-5 flex flex-col justify-between px-6 py-5 desktop:p-12">
        {/* Top Brand Logo + Tagline */}
        <div className="flex items-center justify-between">
          <MentorLogo isotypeSize={38} showTagline />
        </div>

        {/* Bottom Value Proposition (visible on desktop split view) */}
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
          {children}
        </div>
      </main>
    </div>
  );
};
