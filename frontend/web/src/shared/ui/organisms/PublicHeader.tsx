import React from 'react';
import { runtimeConfig } from '@/config';
import { MentorLogo } from '@/components/MentorLogo';
import { Icon } from '../atoms';

export interface PublicHeaderProps {
  /** Optional extra CSS classes */
  className?: string;
}

/**
 * PublicHeader (Organism)
 *
 * Top bar for public authentication and verification views featuring the
 * Mentor brand logo and a "Volver al inicio" link pointing to `runtimeConfig.landingUrl` (MEN-27).
 */
export const PublicHeader: React.FC<PublicHeaderProps> = ({ className = '' }) => {
  return (
    <header
      className={`w-full bg-noche text-white px-6 py-4 flex items-center justify-between border-b border-white/10 ${className}`.trim()}
    >
      <MentorLogo isotypeSize={34} showTagline />

      <a
        href={runtimeConfig.landingUrl}
        className="inline-flex items-center gap-2 rounded-btn border border-white/20 px-3.5 py-2 font-sans text-xs font-semibold text-white transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-cielo"
      >
        <Icon size={14}>
          <line x1="19" y1="12" x2="5" y2="12" />
          <polyline points="12 19 5 12 12 5" />
        </Icon>
        <span>Volver al inicio</span>
      </a>
    </header>
  );
};
