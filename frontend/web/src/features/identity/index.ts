/**
 * Identity bounded-context feature module (Keycloak OIDC + PKCE authentication,
 * strictly in-memory token storage, Open Redirect validation, typed API services,
 * TanStack Query hooks, route guards, session state, and AuthProvider) (MEN-27 / MEN-28).
 */
export * from './services';
export * from './hooks';
export * from './guards';
export * from './utils';
export * from './types/auth.types';
export { useAuthStore } from './store/useAuthStore';
export type { AuthState } from './store/useAuthStore';
export { AuthProvider, useAuth } from './context/AuthProvider';
export type { AuthContextValue } from './context/AuthProvider';
