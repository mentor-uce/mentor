/**
 * Identity bounded-context domain types for Keycloak OIDC authentication
 * and user session lifecycle management (MEN-28).
 */

/** Official platform authorization roles enforced by Mentor */
export type UserRole = 'STUDENT' | 'TUTOR' | 'ADMIN';

/** Session lifecycle states tracked in memory during SPA execution */
export type AuthSessionStatus =
  | 'initializing'
  | 'authenticated'
  | 'unauthenticated'
  | 'error';

export interface AuthenticatedUser {
  /** Unique user identifier (Keycloak `sub` / backend UUID) */
  id: string;
  /** Verified institutional email address (`@uce.edu.ec`) */
  email: string;
  /** User full display name */
  fullName: string;
  /** Academic career or faculty */
  career: string;
  /** Whether the institutional email has been verified */
  emailVerified: boolean;
  /** Assigned Mentor roles decoded from backend profile / JWT claims */
  roles: UserRole[];
  /** Currently active UI role context */
  activeRole: UserRole;
}

export interface UpdateProfilePayload {
  fullName?: string;
  career?: string;
}
