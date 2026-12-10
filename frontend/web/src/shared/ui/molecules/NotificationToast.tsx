import React from 'react';
import { Icon } from '../atoms';
import { FeedbackVariant } from './AlertBanner';

export interface NotificationToastProps {
  /** Unique notification identifier */
  id: string;
  /** Semantic severity level */
  type?: FeedbackVariant;
  /** Optional bold title */
  title?: string;
  /** Notification body text */
  message: string;
  /** Dismiss callback invoked when user clicks the close button */
  onDismiss: (id: string) => void;
}

const TOAST_STYLES: Record<FeedbackVariant, string> = {
  info: 'border-cielo/50 bg-white text-noche',
  success: 'border-turquesa/50 bg-turquesa-soft text-turquesa-profundo',
  warning: 'border-amber-300 bg-amber-50 text-amber-900',
  error: 'border-red-300 bg-red-50 text-red-800',
};

/**
 * NotificationToast (Molecule)
 *
 * Floating notification card with dismiss action, designed to be rendered
 * inside a toast container connected to `useAppStore` (MEN-27).
 */
export const NotificationToast: React.FC<NotificationToastProps> = ({
  id,
  type = 'info',
  title,
  message,
  onDismiss,
}) => {
  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={[
        'flex items-start justify-between gap-3 rounded-2xl border p-4 shadow-card transition-all',
        TOAST_STYLES[type],
      ].join(' ')}
    >
      <div className="space-y-0.5 font-sans text-sm">
        {title && (
          <p className="font-heading text-xs font-bold uppercase tracking-wider">
            {title}
          </p>
        )}
        <p className="text-xs leading-relaxed">{message}</p>
      </div>

      <button
        type="button"
        onClick={() => onDismiss(id)}
        aria-label="Cerrar notificación"
        className="shrink-0 rounded-lg p-1 opacity-70 transition-opacity hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-cielo"
      >
        <Icon size={16}>
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </Icon>
      </button>
    </div>
  );
};
