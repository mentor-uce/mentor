import React from 'react';

export type AlertBannerVariant = 'success' | 'warning' | 'error' | 'info';

export interface AlertBannerProps {
  /** Feedback severity controlling icon, border, and tint colors */
  variant?: AlertBannerVariant;
  /** Optional bold heading inside the banner */
  title?: string;
  /** Main feedback message */
  message: string;
  /** Optional action element (e.g., resend link button) */
  action?: React.ReactNode;
  /** Optional extra CSS classes */
  className?: string;
}

const ALERT_STYLES: Record<AlertBannerVariant, { container: string; iconColor: string }> = {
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
  info: {
    container: 'border-cielo/40 bg-cielo-soft/60 text-noche',
    iconColor: 'text-indigo',
  },
};

/**
 * AlertBanner
 *
 * Contextual feedback banner for identity and dashboard states such as
 * verification success, pending email confirmation, expired tokens, or access denied.
 */
export const AlertBanner: React.FC<AlertBannerProps> = ({
  variant = 'info',
  title,
  message,
  action,
  className = '',
}) => {
  const styles = ALERT_STYLES[variant];
  const role = variant === 'error' ? 'alert' : 'status';

  return (
    <div
      role={role}
      className={[
        'flex items-start gap-3 rounded-xl border p-4 font-sans text-sm',
        styles.container,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Semantic status icon */}
      <span className={`mt-0.5 shrink-0 ${styles.iconColor}`} aria-hidden="true">
        {variant === 'success' && (
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
        )}
        {variant === 'warning' && (
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        )}
        {variant === 'error' && (
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="15" y1="9" x2="9" y2="15" />
            <line x1="9" y1="9" x2="15" y2="15" />
          </svg>
        )}
        {variant === 'info' && (
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
        )}
      </span>

      <div className="flex-1 space-y-1">
        {title && <p className="font-heading text-sm font-semibold">{title}</p>}
        <p className="text-xs leading-relaxed opacity-90">{message}</p>
        {action && <div className="pt-2">{action}</div>}
      </div>
    </div>
  );
};
