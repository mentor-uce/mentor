import React, { Suspense, lazy } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '@/features/identity';
import { RealtimeProvider } from '@/features/realtime';
import { NotificationType, useAppStore } from '@/store';
import { queryClient } from './queryClient';
import { isReactQueryDevtoolsEnabled } from './devtools';

export interface AppProvidersProps {
  /** Root application tree wrapped by global providers */
  children: React.ReactNode;
}

const ReactQueryDevtoolsProduction = isReactQueryDevtoolsEnabled()
  ? lazy(() =>
      import('@tanstack/react-query-devtools/production').then((mod) => ({
        default: mod.ReactQueryDevtools,
      })),
    )
  : null;

const TOAST_STYLES: Record<NotificationType, string> = {
  info: 'border-cielo/50 bg-white text-noche',
  success: 'border-turquesa/50 bg-turquesa-soft text-turquesa-profundo',
  warning: 'border-amber-300 bg-amber-50 text-amber-900',
  error: 'border-red-300 bg-red-50 text-red-800',
};

/**
 * FloatingNotifications
 *
 * Subscribes to `useAppStore` and renders dismissible floating toast
 * notifications in the bottom-right corner of the viewport.
 */
const FloatingNotifications: React.FC = () => {
  const notifications = useAppStore((state) => state.notifications);
  const removeNotification = useAppStore((state) => state.removeNotification);

  if (notifications.length === 0) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      aria-label="Notificaciones del sistema"
      className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] tablet:bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] right-[calc(1rem+env(safe-area-inset-right,0px))] z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 mobile-lg:px-0"
    >
      {notifications.map((item) => (
        <div
          key={item.id}
          role={item.type === 'error' ? 'alert' : 'status'}
          className={[
            'flex items-start justify-between gap-3 rounded-2xl border p-4 shadow-card transition-all',
            TOAST_STYLES[item.type],
          ].join(' ')}
        >
          <div className="space-y-0.5 font-sans text-sm">
            {item.title && (
              <p className="font-heading text-xs font-bold uppercase tracking-wider">
                {item.title}
              </p>
            )}
            <p className="text-xs leading-relaxed">{item.message}</p>
          </div>

          <button
            type="button"
            onClick={() => removeNotification(item.id)}
            aria-label="Cerrar notificación"
            className="shrink-0 rounded-lg p-1 opacity-70 transition-opacity hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-cielo"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
};

/**
 * AppProviders
 *
 * Root provider composition for the Mentor Web SPA (MEN-27):
 * - `QueryClientProvider` for server-state caching and mutations
 * - `BrowserRouter` for declarative client-side routing
 * - `FloatingNotifications` connected to the global Zustand store
 */
export const AppProviders: React.FC<AppProvidersProps> = ({ children }) => {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <RealtimeProvider>
            {children}
            <FloatingNotifications />
            {children}
            <FloatingNotifications />
            {ReactQueryDevtoolsProduction && (
              <Suspense fallback={null}>
                <ReactQueryDevtoolsProduction
                  initialIsOpen={false}
                  buttonPosition="bottom-left"
                />
              </Suspense>
            )}
          </RealtimeProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
};
