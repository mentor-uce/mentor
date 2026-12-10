import React from 'react';

export type StatusBadgeVariant = 'confirmed' | 'pending' | 'error' | 'info';

export interface StatusBadgeProps {
  /** Semantic status variant controlling pill background and text colors */
  variant?: StatusBadgeVariant;
  /** Label displayed inside the pill */
  children: React.ReactNode;
  /** Optional leading dot indicator */
  showDot?: boolean;
  /** Optional extra CSS classes */
  className?: string;
}

const BADGE_STYLES: Record<StatusBadgeVariant, { wrapper: string; dot: string }> = {
  confirmed: {
    wrapper: 'bg-turquesa-soft text-turquesa-profundo',
    dot: 'bg-turquesa-profundo',
  },
  pending: {
    wrapper: 'bg-amber-100 text-amber-800',
    dot: 'bg-amber-500',
  },
  error: {
    wrapper: 'bg-red-100 text-red-700',
    dot: 'bg-red-500',
  },
  info: {
    wrapper: 'bg-cielo-soft text-noche',
    dot: 'bg-cielo',
  },
};

/**
 * StatusBadge
 *
 * Pill-shaped status indicator used across Mentor dashboards and identity flows
 * (e.g., Confirmada/Verificado, Pendiente, Expirado/Error, Online/Presencial).
 */
export const StatusBadge: React.FC<StatusBadgeProps> = ({
  variant = 'info',
  children,
  showDot = false,
  className = '',
}) => {
  const style = BADGE_STYLES[variant];

  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-sans text-xs font-semibold',
        style.wrapper,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {showDot && <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />}
      {children}
    </span>
  );
};
