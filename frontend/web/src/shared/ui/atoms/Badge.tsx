import React from 'react';

export type BadgeVariant = 'confirmed' | 'pending' | 'error' | 'info' | 'neutral';

export interface BadgeProps {
  /** Semantic color preset */
  variant?: BadgeVariant;
  /** Optional leading dot indicator */
  showDot?: boolean;
  /** Badge text content */
  children: React.ReactNode;
  /** Optional extra CSS classes */
  className?: string;
}

const BADGE_STYLES: Record<BadgeVariant, { wrapper: string; dot: string }> = {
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
  neutral: {
    wrapper: 'bg-hielo text-slate-700',
    dot: 'bg-slate-400',
  },
};

/**
 * Badge
 *
 * Pill-shaped status/tag atom aligned with Mentor's semantic palette (MEN-27).
 */
export const Badge: React.FC<BadgeProps> = ({
  variant = 'info',
  showDot = false,
  children,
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
      {showDot && (
        <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      )}
      {children}
    </span>
  );
};
