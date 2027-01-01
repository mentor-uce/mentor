/**
 * Identity bounded-context infrastructure services (Keycloak OIDC + PKCE client,
 * strictly in-memory JWT token store, and typed API Gateway identity services) (MEN-28).
 */
export {
  initKeycloak,
  KEYCLOAK_INIT_OPTIONS,
  keycloakClient,
  resolvePostLogoutUri,
  resolveReturnOrigin,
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

export {
  activateTutorRole,
  getCurrentUserProfile,
  getPublicProfile,
  registerStudent,
  resendVerificationEmail,
  updateCurrentUserProfile,
} from './identityApi';
export type {
  ActivateTutorRoleResponse,
  PublicProfileResponse,
  RegisterStudentRequest,
  RegisterStudentResponse,
  ResendVerificationRequest,
  ResendVerificationResponse,
  UpdateUserProfileRequest,
  UserProfileResponse,
} from './identityApi';
