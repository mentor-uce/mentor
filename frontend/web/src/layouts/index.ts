/**
 * Shared page shell layouts (`PublicAuthLayout` and `AuthenticatedShellLayout`)
 * for the Mentor Web SPA (MEN-27).
 */
export {
  PublicAuthLayout,
  PublicAuthLayoutContext,
  useIsInsidePublicAuthLayout,
} from './PublicAuthLayout';
export type { PublicAuthLayoutProps } from './PublicAuthLayout';

export {
  AuthenticatedShellLayout,
  AuthenticatedShellContext,
  useIsInsideAuthenticatedShell,
} from './AuthenticatedShellLayout';
