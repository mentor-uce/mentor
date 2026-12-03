/**
 * Immutable runtime configuration contract for the Mentor Web SPA (MEN-27 / MEN-28 / MEN-29).
 * Centralizes all cross-app, API Gateway, microfrontend, and Keycloak OIDC
 * endpoints so no hardcoded hosts or client identifiers are scattered across modules.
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
  /** Socket.IO server origin (e.g. `http://localhost:9092` or gateway origin) */
  readonly socketOrigin: string;
  /** Socket.IO Engine.IO handshake path (defaults to `/socket.io`) */
  readonly socketPath: string;
  /** Remote Tutoring microfrontend (`mfe-tutoring`) URL */
  readonly mfeTutoringUrl: string;
  /** Remote Admin microfrontend (`mfe-admin`) URL */
  readonly mfeAdminUrl: string;
  /** Keycloak identity provider base URL */
  readonly keycloakUrl: string;
  /** Keycloak realm name for Mentor institutional authentication */
  readonly keycloakRealm: string;
  /** Keycloak public OIDC client ID configured for PKCE */
  readonly keycloakClientId: string;
  /** Active Vite execution mode (e.g., `development`, `production`) */
  readonly environment: string;
}

function readWindowConfig(
  targetWindow?: { __MENTOR_CONFIG__?: MentorRuntimeConfig },
): MentorRuntimeConfig {
  if (targetWindow) {
    return targetWindow.__MENTOR_CONFIG__ ?? {};
  }
  if (typeof window === 'undefined') {
    return {};
  }
  return window.__MENTOR_CONFIG__ ?? {};
}

function readMetaEnv(
  overrideEnv?: Partial<ImportMetaEnv>,
): Partial<ImportMetaEnv> {
  if (overrideEnv) {
    return overrideEnv;
  }
  return (import.meta as { env?: Partial<ImportMetaEnv> }).env ?? {};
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

function resolveSocketPath(
  ...candidates: Array<string | undefined>
): string {
  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (trimmed) {
      const normalized = trimmed.replace(/\/+$/, '');
      if (!normalized) return '/socket.io';
      return normalized.startsWith('/') ? normalized : `/${normalized}`;
    }
  }
  return '/socket.io';
}

/**
 * Resolves `RuntimeConfig` from an explicit or global `window.__MENTOR_CONFIG__`
 * object, falling back to `VITE_*` environment variables and `/api/v1`.
 */
export function resolveRuntimeConfig(
  targetWindow?: { __MENTOR_CONFIG__?: MentorRuntimeConfig },
  overrideEnv?: Partial<ImportMetaEnv>,
): Readonly<RuntimeConfig> {
  const windowConfig = readWindowConfig(targetWindow);
  const env = readMetaEnv(overrideEnv);

  const resolvedApiBaseUrl = resolveUrl(
    windowConfig.apiBaseUrl,
    windowConfig.apiGatewayUrl,
    env.VITE_API_BASE_URL,
    env.VITE_API_GATEWAY_URL,
    '/api/v1',
  );

  return Object.freeze({
    landingUrl: resolveUrl(
      windowConfig.landingUrl,
      env.VITE_LANDING_URL,
      'http://localhost:4321',
    ),
    appUrl: resolveUrl(
      windowConfig.appUrl,
      env.VITE_APP_URL,
      'http://localhost:5173',
    ),
    apiBaseUrl: resolvedApiBaseUrl,
    apiGatewayUrl: resolvedApiBaseUrl,
    socketOrigin: resolveUrl(
      windowConfig.socketOrigin,
      env.VITE_SOCKET_ORIGIN,
      'http://localhost:9092',
    ),
    socketPath: resolveSocketPath(
      windowConfig.socketPath,
      env.VITE_SOCKET_PATH,
      '/socket.io',
    ),
    mfeTutoringUrl: resolveUrl(
      windowConfig.mfeTutoringUrl,
      env.VITE_MFE_TUTORING_URL,
      'http://localhost:5174',
    ),
    mfeAdminUrl: resolveUrl(
      windowConfig.mfeAdminUrl,
      env.VITE_MFE_ADMIN_URL,
      'http://localhost:5175',
    ),
    keycloakUrl: resolveUrl(
      windowConfig.keycloakUrl,
      env.VITE_KEYCLOAK_URL,
      'http://localhost:8081',
    ),
    keycloakRealm:
      windowConfig.keycloakRealm?.trim() ||
      env.VITE_KEYCLOAK_REALM?.trim() ||
      'mentor',
    keycloakClientId:
      windowConfig.keycloakClientId?.trim() ||
      env.VITE_KEYCLOAK_CLIENT_ID?.trim() ||
      'mentor-web',
    environment: (env as { MODE?: string }).MODE || 'development',
  });
}

/**
 * Frozen runtime configuration object resolving `window.__MENTOR_CONFIG__` first,
 * then `VITE_*` environment variables, and finally safe defaults (`/api/v1`).
 */
export const runtimeConfig: Readonly<RuntimeConfig> = resolveRuntimeConfig();
