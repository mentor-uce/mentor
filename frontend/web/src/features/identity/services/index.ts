/**
 * Identity bounded-context infrastructure services (Keycloak OIDC + PKCE client
 * and strictly in-memory JWT token store) for MEN-28.
 */
export {
  initKeycloak,
  KEYCLOAK_INIT_OPTIONS,
  keycloakClient,
} from './keycloakClient';

export {
  bindInMemoryAuthTokenProvider,
  clearTokensInMemory,
  ensureFreshAccessToken,
  getInMemoryAuthSnapshot,
  setTokensInMemory,
  syncTokensFromKeycloak,
} from './tokenMemoryStore';
export type { InMemoryTokenSnapshot } from './tokenMemoryStore';
