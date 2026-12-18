/**
 * Microfrontend integration boundaries, Module Federation registry, and host
 * ErrorBoundary wrapper (`mfe-tutoring` and `mfe-admin`) for the Mentor Web shell (MEN-27).
 */
export {
  MICROFRONTEND_REGISTRY,
  SHARED_SINGLETON_DEPENDENCIES,
} from './registry';
export type {
  MicrofrontendId,
  MicrofrontendRemoteConfig,
} from './registry';

export {
  MicrofrontendErrorBoundary,
  MicrofrontendHost,
} from './MicrofrontendHost';
export type { MicrofrontendHostProps } from './MicrofrontendHost';
