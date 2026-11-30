/**
 * Immutable runtime configuration contract for the Mentor Web SPA (MEN-27 / MEN-29).
 * Centralizes all cross-app, API Gateway, and microfrontend URLs so no hardcoded
 * hosts are scattered across components or service modules.
 */
export interface RuntimeConfig {
  /** Public Astro landing page origin */
  readonly landingUrl: string;
  /** Mentor Web SPA shell origin */
  readonly appUrl: string;
  /** Resolved API Gateway base URL for REST `/api/v1` requests */
  readonly apiBaseUrl: string;
  /** Alias of `apiBaseUrl` kept for existing consumers */
  readonly apiGatewayUrl: string;
  /** Remote Tutoring microfrontend (`mfe-tutoring`) URL */
  readonly mfeTutoringUrl: string;
  /** Remote Admin microfrontend (`mfe-admin`) URL */
  readonly mfeAdminUrl: string;
  /** Active Vite execution mode (e.g., `development`, `production`) */
  readonly environment: string;
}

function readWindowConfig(): MentorRuntimeConfig {
  if (typeof window === 'undefined') {
    return {};
  }
  return window.__MENTOR_CONFIG__ ?? {};
}

function resolveUrl(
  ...candidates: Array<string | undefined>
): string {
  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (trimmed) {
      return trimmed.replace(/\/+$/, '') || '/';
    }
  }
  return '';
}

const windowConfig = readWindowConfig();

const resolvedApiBaseUrl = resolveUrl(
  windowConfig.apiBaseUrl,
  windowConfig.apiGatewayUrl,
  import.meta.env.VITE_API_BASE_URL,
  import.meta.env.VITE_API_GATEWAY_URL,
  '/api/v1',
);

/**
 * Frozen runtime configuration object resolving `window.__MENTOR_CONFIG__` first,
 * then `VITE_*` environment variables, and finally safe defaults (`/api/v1`).
 */
export const runtimeConfig: Readonly<RuntimeConfig> = Object.freeze({
  landingUrl: resolveUrl(
    windowConfig.landingUrl,
    import.meta.env.VITE_LANDING_URL,
    'http://localhost:4321',
  ),
  appUrl: resolveUrl(
    windowConfig.appUrl,
    import.meta.env.VITE_APP_URL,
    'http://localhost:5173',
  ),
  apiBaseUrl: resolvedApiBaseUrl,
  apiGatewayUrl: resolvedApiBaseUrl,
  mfeTutoringUrl: resolveUrl(
    windowConfig.mfeTutoringUrl,
    import.meta.env.VITE_MFE_TUTORING_URL,
    'http://localhost:5174',
  ),
  mfeAdminUrl: resolveUrl(
    windowConfig.mfeAdminUrl,
    import.meta.env.VITE_MFE_ADMIN_URL,
    'http://localhost:5175',
  ),
  environment: import.meta.env.MODE || 'development',
});
