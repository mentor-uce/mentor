import React, { useId, useState } from 'react';

export interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Uppercase tracked label rendered above the input field */
  label: string;
  /** Validation error message; triggers error border and helper text when present */
  error?: string;
  /** Optional subtle hint shown below the input when there is no error */
  helperText?: string;
}

/**
 * FormInput
 *
 * Accessible form input styled according to Mentor's Figma identity screens:
 * - Uppercase Inter label with wide letter spacing (`tracking-wider`)
 * - Rounded input with subtle border and Cielo/Indigo focus ring
 * - Built-in password visibility toggle when `type="password"`
 * - Inline validation error state with `aria-invalid` and `aria-describedby`
 */
export const FormInput: React.FC<FormInputProps> = ({
  label,
  error,
  helperText,
  type = 'text',
  id,
  className = '',
  ...rest
}) => {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const feedbackId = `${inputId}-feedback`;
  const [showPassword, setShowPassword] = useState(false);

  const isPasswordField = type === 'password';
  const resolvedType = isPasswordField && showPassword ? 'text' : type;
  const hasError = Boolean(error);

  return (
    <div className="w-full space-y-1.5">
      <label
        htmlFor={inputId}
        className="block font-sans text-xs font-semibold uppercase tracking-wider text-slate-600"
      >
        {label}
      </label>

      <div className="relative">
        <input
          id={inputId}
          type={resolvedType}
          aria-invalid={hasError}
          aria-describedby={hasError || helperText ? feedbackId : undefined}
          className={[
            'w-full rounded-xl border bg-white px-4 py-2.5 font-sans text-sm text-noche placeholder:text-slate-400',
            'transition-colors duration-150 focus:outline-none focus:ring-2',
            isPasswordField ? 'pr-11' : '',
            hasError
              ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
              : 'border-mentor-border focus:border-indigo focus:ring-cielo/30',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          {...rest}
        />

        {/* Password visibility toggle button */}
        {isPasswordField && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-noche focus:outline-none focus-visible:text-indigo"
          >
            {showPassword ? (
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            ) : (
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        )}
      </div>

      {/* Inline validation error or subtle helper text */}
      {hasError ? (
        <p id={feedbackId} role="alert" className="font-sans text-xs font-medium text-red-600">
          {error}
        </p>
      ) : helperText ? (
        <p id={feedbackId} className="font-sans text-xs text-slate-500">
          {helperText}
        </p>
      ) : null}
    </div>
  );
};
