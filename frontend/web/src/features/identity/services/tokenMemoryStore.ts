import { setRealtimeTokenProvider } from '@/adapters';
import { runtimeConfig } from '@/config';
import { setAuthTokenProvider } from '@/services/api';
import { keycloakClient } from './keycloakClient';

/**
 * Decoded JWT payload shape covering standard OIDC expiration and Keycloak role claims.
 */
interface KeycloakJwtPayload {
  exp?: number;
  realm_access?: {
    roles?: string[];
  };
  resource_access?: Record<
    string,
    {
      roles?: string[];
    }
  >;
}

export interface InMemoryTokenSnapshot {
  /** Active OIDC access token stored strictly in RAM */
  readonly accessToken: string | null;
  /** Active OIDC ID token stored strictly in RAM */
  readonly idToken: string | null;
  /** Token expiration timestamp in Unix milliseconds */
  readonly expiresAt: number | null;
  /** Deduplicated roles decoded from the JWT claims */
  readonly roles: readonly string[];
}

/**
 * Strictly in-memory token state (MEN-28 security invariant).
 * NEVER persist tokens or session state in `localStorage`, `sessionStorage`,
 * or application-managed cookies.
 */
let memorySnapshot: InMemoryTokenSnapshot = Object.freeze({
  accessToken: null,
  idToken: null,
  expiresAt: null,
  roles: Object.freeze([]),
});

/**
 * Decodes a Base64URL-encoded JWT payload safely without external dependencies.
 */
function decodeJwtPayload(token: string): KeycloakJwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;

    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = atob(padded);
    return JSON.parse(json) as KeycloakJwtPayload;
  } catch {
    return null;
  }
}

/**
 * Extracts expiration timestamp (ms) and deduplicated Keycloak roles from an access token.
 */
function extractClaimsFromToken(accessToken: string): {
  expiresAt: number | null;
  roles: readonly string[];
} {
  const payload = decodeJwtPayload(accessToken);
  if (!payload) {
    return { expiresAt: null, roles: Object.freeze([]) };
  }

  const expiresAt = typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  const realmRoles = payload.realm_access?.roles ?? [];
  const clientRoles =
    payload.resource_access?.[runtimeConfig.keycloakClientId]?.roles ?? [];

  const uniqueRoles = Array.from(new Set([...realmRoles, ...clientRoles]));
  return {
    expiresAt,
    roles: Object.freeze(uniqueRoles),
  };
}

/**
 * Stores OIDC tokens strictly in memory and decodes JWT expiration and roles.
 */
export function setTokensInMemory(
  accessToken: string | null,
  idToken: string | null = null,
): InMemoryTokenSnapshot {
  if (!accessToken) {
    return clearTokensInMemory();
  }

  const { expiresAt, roles } = extractClaimsFromToken(accessToken);

  memorySnapshot = Object.freeze({
    accessToken,
    idToken,
    expiresAt,
    roles,
  });

  return memorySnapshot;
}

/**
 * Synchronizes the in-memory token store from the singleton `keycloakClient`.
 */
export function syncTokensFromKeycloak(): InMemoryTokenSnapshot {
  if (!keycloakClient.authenticated || !keycloakClient.token) {
    return clearTokensInMemory();
  }

  return setTokensInMemory(
    keycloakClient.token ?? null,
    keycloakClient.idToken ?? null,
  );
}

/**
 * Clears all in-memory OIDC tokens and decoded roles.
 */
export function clearTokensInMemory(): InMemoryTokenSnapshot {
  memorySnapshot = Object.freeze({
    accessToken: null,
    idToken: null,
    expiresAt: null,
    roles: Object.freeze([]),
  });
  return memorySnapshot;
}

/**
 * Returns an immutable snapshot of the current in-memory auth tokens and roles.
 */
export function getInMemoryAuthSnapshot(): InMemoryTokenSnapshot {
  return memorySnapshot;
}

/**
 * Ensures a valid access token is available before each HTTP request by invoking
 * `keycloakClient.updateToken(minValiditySeconds)` (default 30s) when authenticated.
 * Clears memory state if refresh fails so expired sessions fail cleanly.
 */
export async function ensureFreshAccessToken(
  minValiditySeconds = 30,
): Promise<string | null> {
  if (keycloakClient.authenticated) {
    try {
      const refreshed = await keycloakClient.updateToken(minValiditySeconds);
      if (refreshed || memorySnapshot.accessToken !== keycloakClient.token) {
        syncTokensFromKeycloak();
      }
    } catch {
      clearTokensInMemory();
      return null;
    }
  }

  return memorySnapshot.accessToken;
}

/**
 * Connects the in-memory token store with `apiClient` via `setAuthTokenProvider`,
 * enabling automatic `updateToken(30)` refresh and `Authorization: Bearer <token>`
 * header injection before every API Gateway request.
 */
export function bindInMemoryAuthTokenProvider(): void {
  setAuthTokenProvider(() => ensureFreshAccessToken(30));
  setRealtimeTokenProvider(() => ensureFreshAccessToken(30));
}

// Automatically bind the in-memory token provider on module initialization
bindInMemoryAuthTokenProvider();
