/// <reference types="vite/client" />

/**
 * Runtime configuration injected via `public/config.js` before the SPA bundle loads.
 * Contains only public gateway/origin settings; never store secrets or internal
 * microservice addresses here.
 */
interface MentorRuntimeConfig {
  readonly apiBaseUrl?: string;
  readonly apiGatewayUrl?: string;
  readonly socketOrigin?: string;
  readonly socketPath?: string;
  readonly landingUrl?: string;
  readonly appUrl?: string;
  readonly mfeTutoringUrl?: string;
  readonly mfeAdminUrl?: string;
  readonly keycloakUrl?: string;
  readonly keycloakRealm?: string;
  readonly keycloakClientId?: string;
}

interface Window {
  __MENTOR_CONFIG__?: MentorRuntimeConfig;
}

/**
 * Typed Vite environment variables exposed to the Mentor Web SPA.
 * Only `VITE_*` prefixed keys are bundled into client-side code.
 */
interface ImportMetaEnv {
  readonly VITE_LANDING_URL?: string;
  readonly VITE_APP_URL?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_API_GATEWAY_URL?: string;
  readonly VITE_MFE_TUTORING_URL?: string;
  readonly VITE_MFE_ADMIN_URL?: string;
  readonly VITE_KEYCLOAK_URL?: string;
  readonly VITE_KEYCLOAK_REALM?: string;
  readonly VITE_KEYCLOAK_CLIENT_ID?: string;
  readonly VITE_API_URL?: string;
  readonly VITE_GRAPHQL_URL?: string;
  readonly VITE_SOCKET_ORIGIN?: string;
  readonly VITE_SOCKET_PATH?: string;
  readonly VITE_WS_URL?: string;
  readonly VITE_STUN_URL?: string;
  readonly VITE_ENABLE_DEVTOOLS?: string;
  readonly VITE_ENABLE_SOURCEMAPS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
