/**
 * Application shell bootstrap, global providers (React Query, Router, Notifications),
 * and root route composition for the Mentor Web SPA (MEN-27).
 */
export { AppProviders } from './AppProviders';
export type { AppProvidersProps } from './AppProviders';
export { AppRouter } from './AppRouter';
export { queryClient, shouldRetryQuery } from './queryClient';
export { queryKeys } from './queryKeys';
