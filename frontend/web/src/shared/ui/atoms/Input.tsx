import React from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Applies error border and focus ring styling when true */
  hasError?: boolean;
}

/**
 * Input
 *
 * Core Atomic Design text input styled with Mentor's border, radius, and
 * Cielo/Indigo focus tokens (MEN-27). Composed by higher-level form molecules.
 */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ hasError = false, className = '', ...rest }, ref) => {
    return (
      <input
        ref={ref}
        aria-invalid={hasError}
        className={[
          'w-full rounded-input border bg-white px-4 py-2.5 font-sans text-sm text-noche placeholder:text-slate-400',
          'transition-colors duration-150 focus:outline-none focus:ring-2',
          'disabled:cursor-not-allowed disabled:bg-hielo disabled:text-slate-500',
          hasError
            ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
            : 'border-mentor-border focus:border-indigo focus:ring-cielo/30',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...rest}
      />
    );
  },
);

Input.displayName = 'Input';
