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

/**
 * Init options for the packaged Tauri apps (Windows `.exe` and Android APK), which run
 * from `http://tauri.localhost`. Silent `check-sso` relies on a hidden Keycloak iframe
 * and third-party cookies; the Android WebView blocks those, so the iframe may never
 * answer and the app would wait forever on "Conectando…". Without `onLoad`, `init()`
 * only processes a returning `?code=` callback and otherwise resolves unauthenticated at
 * once, so `LoginPage` redirects to the Keycloak page (whose own cookie still gives SSO).
 */
export const NATIVE_KEYCLOAK_INIT_OPTIONS: Readonly<KeycloakInitOptions> = Object.freeze({
  pkceMethod: 'S256',
  checkLoginIframe: false,
});

/** Upper bound for the silent session check before the SPA continues to the login redirect. */
export const KEYCLOAK_INIT_TIMEOUT_MS = 8000;

/** True when the SPA runs inside a Tauri WebView (desktop or Android) rather than a browser. */
export function isNativeShell(
  targetWindow: Window | undefined = typeof window !== 'undefined' ? window : undefined,
): boolean {
  if (!targetWindow) return false;
  return (
    '__TAURI_INTERNALS__' in targetWindow ||
    targetWindow.location?.hostname === 'tauri.localhost'
  );
}

/**
 * Origin Keycloak must send the user back to after sign-in. In the browser it is the
 * configured app URL; inside the Tauri apps it is the WebView's own origin
 * (`http://tauri.localhost`), otherwise the login would finish in the system browser
 * and never return to the app.
 */
export function resolveReturnOrigin(configuredAppUrl: string): string {
  if (isNativeShell() && typeof window !== 'undefined') {
    return window.location.origin;
  }
  return configuredAppUrl.replace(/\/+$/, '');
}

/**
 * Where Keycloak sends the user after sign-out: the public landing in the browser, the
 * app's own login screen inside the native shells (the landing is not part of the app).
 */
export function resolvePostLogoutUri(landingUrl: string): string {
  if (isNativeShell() && typeof window !== 'undefined') {
    return `${window.location.origin}/login`;
  }
  return landingUrl;
}

function hasOidcCallback(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.has('state') && (params.has('code') || params.has('error'));
}

/**
 * Resolves `false` (no session) if the silent check does not settle in time, so a blocked
 * iframe can never leave the login screen stuck. A returning `?code=` callback is not
 * capped: the token exchange must finish to avoid losing the user's sign-in.
 */
function withInitTimeout(initPromise: Promise<boolean>, timeoutMs: number): Promise<boolean> {
  if (hasOidcCallback()) return initPromise;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => {
      console.warn('[auth] Keycloak silent session check timed out; continuing to sign-in.');
      resolve(false);
    }, timeoutMs);
  });
  return Promise.race([initPromise, timeout]).finally(() => clearTimeout(timer));
}

/** Cached initialization promise preventing duplicate `init()` calls in React StrictMode */
let keycloakInitPromise: Promise<boolean> | null = null;

/**
 * Idempotently initializes the singleton `keycloakClient` (browser: `KEYCLOAK_INIT_OPTIONS`,
 * Tauri: `NATIVE_KEYCLOAK_INIT_OPTIONS`). Safe to call multiple times; returns the same promise.
 */
export function initKeycloak(timeoutMs: number = KEYCLOAK_INIT_TIMEOUT_MS): Promise<boolean> {
  if (!keycloakInitPromise) {
    const options = isNativeShell() ? NATIVE_KEYCLOAK_INIT_OPTIONS : KEYCLOAK_INIT_OPTIONS;
    keycloakInitPromise = withInitTimeout(keycloakClient.init({ ...options }), timeoutMs);
  }
  return keycloakInitPromise;
}

/**
 * Resets the cached initialization promise so isolated tests can re-run `initKeycloak()`.
 */
export function resetKeycloakInitForTests(): void {
  keycloakInitPromise = null;
}
