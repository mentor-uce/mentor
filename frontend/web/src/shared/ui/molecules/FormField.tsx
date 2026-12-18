import React, { useId, useState } from 'react';
import { Icon, Input, InputProps } from '../atoms';

export interface FormFieldProps extends Omit<InputProps, 'hasError'> {
  /** Uppercase tracked label rendered above the Input atom */
  label: string;
  /** Validation error message rendered below the input */
  error?: string;
  /** Optional helper text shown when no error is present */
  helperText?: string;
}

/**
 * FormField (Molecule)
 *
 * Composes an uppercase tracked label, the `Input` atom (with optional
 * password visibility toggle), helper text, and accessible error feedback
 * wired via `aria-invalid` and `aria-describedby` (MEN-27).
 */
export const FormField: React.FC<FormFieldProps> = ({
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
        <Input
          id={inputId}
          type={resolvedType}
          hasError={hasError}
          aria-describedby={hasError || helperText ? feedbackId : undefined}
          className={`${isPasswordField ? 'pr-11' : ''} ${className}`.trim()}
          {...rest}
        />

        {isPasswordField && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-noche focus:outline-none focus-visible:text-indigo"
          >
            <Icon size={16}>
              {showPassword ? (
                <>
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                  <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                  <line x1="1" y1="1" x2="23" y2="23" />
                </>
              ) : (
                <>
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </>
              )}
            </Icon>
          </button>
        )}
      </div>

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
