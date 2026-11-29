import React from 'react';

export type SpinnerSize = 'sm' | 'md' | 'lg';

export interface SpinnerProps {
  /** Visual diameter preset */
  size?: SpinnerSize;
  /** Accessible status label announced to screen readers */
  label?: string;
  /** Optional extra CSS classes */
  className?: string;
}

const SIZE_CLASSES: Record<SpinnerSize, string> = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-8 w-8',
};

/**
 * Spinner
 *
 * Accessible animated loading indicator atom used inside async buttons,
 * cards, and full-view loading states (MEN-27).
 */
export const Spinner: React.FC<SpinnerProps> = ({
  size = 'md',
  label = 'Cargando...',
  className = '',
}) => {
  return (
    <span role="status" aria-label={label} className="inline-flex items-center">
      <svg
        className={`animate-spin text-current ${SIZE_CLASSES[size]} ${className}`}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        />
        <path
          className="opacity-90"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
        />
      </svg>
    </span>
  );
};
