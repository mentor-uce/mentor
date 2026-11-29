/**
 * Immutable runtime configuration contract for the Mentor Web SPA (MEN-27 / MEN-28).
 * Centralizes all cross-app, API Gateway, microfrontend, and Keycloak OIDC
 * endpoints so no hardcoded hosts or client identifiers are scattered across modules.
 */
export interface RuntimeConfig {
  /** Public Astro landing page origin */
  readonly landingUrl: string;
  /** Mentor Web SPA shell origin */
  readonly appUrl: string;
  /** Backend API Gateway base URL for REST `/api/v1` requests */
  readonly apiGatewayUrl: string;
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

/**
 * Frozen runtime configuration object reading `VITE_*` environment variables
 * with safe local development defaults.
 */
export const runtimeConfig: Readonly<RuntimeConfig> = Object.freeze({
  landingUrl: import.meta.env.VITE_LANDING_URL || 'http://localhost:4321',
  appUrl: import.meta.env.VITE_APP_URL || 'http://localhost:5173',
  apiGatewayUrl:
    import.meta.env.VITE_API_GATEWAY_URL || 'http://localhost:8080/api/v1',
  mfeTutoringUrl:
    import.meta.env.VITE_MFE_TUTORING_URL || 'http://localhost:5174',
  mfeAdminUrl: import.meta.env.VITE_MFE_ADMIN_URL || 'http://localhost:5175',
  keycloakUrl: import.meta.env.VITE_KEYCLOAK_URL || 'http://localhost:8081',
  keycloakRealm: import.meta.env.VITE_KEYCLOAK_REALM || 'mentor',
  keycloakClientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID || 'mentor-web',
  environment: import.meta.env.MODE || 'development',
});
