import Keycloak, { KeycloakInitOptions } from 'keycloak-js';
import { runtimeConfig } from '@/config';

/**
 * Mandatory OIDC + PKCE initialization options enforced by MEN-28:
 * - `pkceMethod: 'S256'` for Proof Key for Code Exchange security
 * - `checkLoginIframe: false` to avoid third-party cookie/iframe issues
 * - `onLoad: 'check-sso'` to silently inspect existing SSO sessions without forcing login
 */
export const KEYCLOAK_INIT_OPTIONS: Readonly<KeycloakInitOptions> = Object.freeze({
  pkceMethod: 'S256',
  checkLoginIframe: false,
  onLoad: 'check-sso',
  silentCheckSsoRedirectUri:
    typeof window !== 'undefined'
      ? `${window.location.origin}/silent-check-sso.html`
      : undefined,
  silentCheckSsoFallback: false,
});

/**
 * Single singleton Keycloak client instance shared across the Mentor Web SPA.
 * Never instantiate additional `new Keycloak(...)` instances elsewhere.
 */
export const keycloakClient = new Keycloak({
  url: runtimeConfig.keycloakUrl,
  realm: runtimeConfig.keycloakRealm,
  clientId: runtimeConfig.keycloakClientId,
});

/** Cached initialization promise preventing duplicate `init()` calls in React StrictMode */
let keycloakInitPromise: Promise<boolean> | null = null;

/**
 * Idempotently initializes the singleton `keycloakClient` using `KEYCLOAK_INIT_OPTIONS`.
 * Safe to call multiple times; returns the same initialization promise.
 */
export function initKeycloak(): Promise<boolean> {
  if (!keycloakInitPromise) {
    keycloakInitPromise = keycloakClient.init({ ...KEYCLOAK_INIT_OPTIONS });
  }
  return keycloakInitPromise;
}

/**
 * Resets the cached initialization promise so isolated tests can re-run `initKeycloak()`.
 */
export function resetKeycloakInitForTests(): void {
  keycloakInitPromise = null;
}
