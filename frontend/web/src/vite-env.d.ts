/// <reference types="vite/client" />

/**
 * Typed Vite environment variables exposed to the Mentor Web SPA.
 * Only `VITE_*` prefixed keys are bundled into client-side code.
 */
interface ImportMetaEnv {
  readonly VITE_LANDING_URL?: string;
  readonly VITE_APP_URL?: string;
  readonly VITE_API_GATEWAY_URL?: string;
  readonly VITE_MFE_TUTORING_URL?: string;
  readonly VITE_MFE_ADMIN_URL?: string;
  readonly VITE_KEYCLOAK_URL?: string;
  readonly VITE_KEYCLOAK_REALM?: string;
  readonly VITE_KEYCLOAK_CLIENT_ID?: string;
  readonly VITE_API_URL?: string;
  readonly VITE_GRAPHQL_URL?: string;
  readonly VITE_WS_URL?: string;
  readonly VITE_STUN_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
