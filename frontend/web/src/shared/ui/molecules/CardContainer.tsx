import React from 'react';

export type CardVariant = 'elevated' | 'bordered' | 'dark';
export type CardRadius = '2xl' | '3xl';

export interface CardContainerProps {
  /** Surface style preset (`elevated`, `bordered`, or `dark` Noche) */
  variant?: CardVariant;
  /** Corner radius preset (`rounded-2xl` or `rounded-3xl`) */
  radius?: CardRadius;
  /** Optional extra CSS classes */
  className?: string;
  /** Inner card content */
  children: React.ReactNode;
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  elevated: 'bg-white text-noche shadow-card border border-mentor-border/60',
  bordered: 'bg-white text-noche border border-mentor-border',
  dark: 'bg-noche text-white shadow-card border border-slate-800',
};

const RADIUS_CLASSES: Record<CardRadius, string> = {
  '2xl': 'rounded-2xl',
  '3xl': 'rounded-3xl',
};

/**
 * CardContainer (Molecule)
 *
 * Reusable surface container supporting `elevated`, `bordered`, and `dark` (Noche)
 * presets across Mentor dashboards and authentication cards (MEN-27).
 */
export const CardContainer: React.FC<CardContainerProps> = ({
  variant = 'elevated',
  radius = '2xl',
  className = '',
  children,
}) => {
  return (
    <div
      className={[
        VARIANT_CLASSES[variant],
        RADIUS_CLASSES[radius],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </div>
  );
};
