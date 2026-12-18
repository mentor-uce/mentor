import React from 'react';
import { Spinner } from './Spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual style variant aligned with Mentor's design tokens */
  variant?: ButtonVariant;
  /** Padding and typography scale */
  size?: ButtonSize;
  /** Displays an inline Spinner atom and disables interaction while loading */
  isLoading?: boolean;
  /** Stretches button to full container width */
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-indigo text-white hover:bg-indigo-hover shadow-sm focus-visible:ring-cielo',
  secondary:
    'bg-noche text-white hover:bg-slate-800 shadow-sm focus-visible:ring-cielo',
  outline:
    'border border-indigo/40 bg-white text-indigo hover:bg-indigo-soft focus-visible:ring-cielo',
  ghost:
    'bg-transparent text-noche hover:bg-hielo focus-visible:ring-cielo',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3.5 py-2 text-xs',
  md: 'px-4 py-2.5 text-sm',
  lg: 'px-5 py-3 text-sm',
};

/**
 * Button
 *
 * Core Atomic Design button supporting `primary`, `secondary`, `outline`,
 * and `ghost` variants along with an accessible `isLoading` spinner state (MEN-27).
 */
export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  fullWidth = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}) => {
  const isDisabled = Boolean(disabled || isLoading);

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={isLoading}
      className={[
        'inline-flex items-center justify-center gap-2 rounded-btn font-sans font-semibold transition-all duration-150',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        'active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {isLoading && <Spinner size="sm" />}
      <span>{children}</span>
    </button>
  );
};
