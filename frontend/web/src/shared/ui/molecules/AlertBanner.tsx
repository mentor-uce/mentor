import React from 'react';
import { Icon } from '../atoms';

export type FeedbackVariant = 'info' | 'success' | 'warning' | 'error';

export interface AlertBannerProps {
  /** Semantic severity level */
  variant?: FeedbackVariant;
  /** Optional bold heading */
  title?: string;
  /** Main feedback message */
  message: string;
  /** Optional action element (e.g., retry or resend button) */
  action?: React.ReactNode;
  /** Optional extra CSS classes */
  className?: string;
}

const ALERT_STYLES: Record<FeedbackVariant, { container: string; iconColor: string }> = {
  info: {
    container: 'border-cielo/40 bg-cielo-soft/60 text-noche',
    iconColor: 'text-indigo',
  },
  success: {
    container: 'border-turquesa/40 bg-turquesa-soft/60 text-turquesa-profundo',
    iconColor: 'text-turquesa-profundo',
  },
  warning: {
    container: 'border-amber-300/70 bg-amber-50 text-amber-900',
    iconColor: 'text-amber-600',
  },
  error: {
    container: 'border-red-300/70 bg-red-50 text-red-800',
    iconColor: 'text-red-600',
  },
};

/**
 * AlertBanner (Molecule)
 *
 * Static inline feedback banner supporting `info`, `success`, `warning`,
 * and `error` states using the `Icon` atom and Mentor semantic palette (MEN-27).
 */
export const AlertBanner: React.FC<AlertBannerProps> = ({
  variant = 'info',
  title,
  message,
  action,
  className = '',
}) => {
  const styles = ALERT_STYLES[variant];

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={[
        'flex items-start gap-3 rounded-xl border p-4 font-sans text-sm',
        styles.container,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span className={`mt-0.5 shrink-0 ${styles.iconColor}`}>
        <Icon size={18}>
          {variant === 'success' && (
            <>
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </>
          )}
          {variant === 'warning' && (
            <>
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </>
          )}
          {variant === 'error' && (
            <>
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </>
          )}
          {variant === 'info' && (
            <>
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </>
          )}
        </Icon>
      </span>

      <div className="flex-1 space-y-1">
        {title && <p className="font-heading text-sm font-semibold">{title}</p>}
        <p className="text-xs leading-relaxed opacity-90">{message}</p>
        {action && <div className="pt-2">{action}</div>}
      </div>
    </div>
  );
};
