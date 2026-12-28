import { socketIoRealtimeAdapter } from '@/adapters';
import { apiClient, type UserProfileResponseDto } from '@/services/api';
import { UserRole } from '../types/auth.types';
import { keycloakClient } from './keycloakClient';
import { syncTokensFromKeycloak } from './tokenMemoryStore';

const VALID_ROLES: readonly UserRole[] = ['STUDENT', 'TUTOR', 'ADMIN'];

/**
 * Normalizes raw role strings from backend DTOs or JWT claims into official
 * Mentor `UserRole` values (`STUDENT`, `TUTOR`, `ADMIN`), defaulting to `['STUDENT']`.
 */
export function normalizeUserRoles(
  rawRoles?: readonly string[] | null,
): UserRole[] {
  if (!rawRoles || rawRoles.length === 0) {
    return ['STUDENT'];
  }
  const matched = rawRoles
    .map((role) => role.toUpperCase())
    .filter((role): role is UserRole =>
      VALID_ROLES.includes(role as UserRole),
    );
  return matched.length > 0 ? Array.from(new Set(matched)) : ['STUDENT'];
}

/**
 * Maps a `UserProfileResponseDto` from `/api/v1/users/me` into `UserProfileResponse`,
 * accepting either `emailVerified` or `isVerified` from the backend payload.
 */
export function mapUserProfileDto(
  dto: Partial<UserProfileResponseDto>,
  fallback?: Partial<UserProfileResponse>,
): UserProfileResponse {
  const roles = dto.roles
    ? normalizeUserRoles(dto.roles)
    : fallback?.roles ?? ['STUDENT'];

  return {
    id: dto.id ?? fallback?.id ?? '',
    fullName: dto.fullName ?? fallback?.fullName ?? '',
    email: dto.email ?? fallback?.email ?? '',
    career: dto.career ?? fallback?.career ?? '',
    emailVerified:
      dto.emailVerified ?? dto.isVerified ?? fallback?.emailVerified ?? false,
    roles,
    createdAt: dto.createdAt ?? fallback?.createdAt ?? '',
  };
}

/**
 * Request DTO for student registration.
 * Intentionally omits any `role` property so the backend always assigns `STUDENT`.
 */
export interface RegisterStudentRequest {
  fullName: string;
  email: string;
  password: string;
  career: string;
}

export interface RegisterStudentResponse {
  message: string;
  email: string;
  verificationEmailSent?: boolean;
}

export interface ResendVerificationRequest {
  email: string;
}

export interface ResendVerificationResponse {
  message: string;
}

export interface UserProfileResponse {
  id: string;
  fullName: string;
  email: string;
  career: string;
  emailVerified: boolean;
  roles: UserRole[];
  createdAt: string;
}

/** Public data of a user (`GET /users/{id}/public-profile`): no email, bio, photo or ratings yet. */
export interface PublicProfileResponse {
  id: string;
  fullName: string;
  career: string;
  isTutor: boolean;
}

export interface UpdateUserProfileRequest {
  fullName: string;
  career: string;
}

export interface ActivateTutorRoleResponse {
  user: UserProfileResponse;
  tokenRefreshRequired: boolean;
  message: string;
}

/**
 * Registers a new UCE student account (`POST /auth/register`).
 * Explicitly whitelists `{ fullName, email, password, career }` to guarantee
 * no privileged `role` field is ever transmitted from the client.
 */
export async function registerStudent(
  payload: RegisterStudentRequest,
): Promise<RegisterStudentResponse> {
  const sanitizedPayload: RegisterStudentRequest = {
    fullName: payload.fullName.trim(),
    email: payload.email.trim(),
    password: payload.password,
    career: payload.career.trim(),
  };

  const response = await apiClient.post<RegisterStudentResponse>(
    '/auth/register',
    sanitizedPayload,
  );
  return response.data;
}

/**
 * Requests a new `@uce.edu.ec` verification email (`POST /auth/resend-verification`).
 */
export async function resendVerificationEmail(
  payload: ResendVerificationRequest,
): Promise<ResendVerificationResponse> {
  const response = await apiClient.post<ResendVerificationResponse>(
    '/auth/resend-verification',
    { email: payload.email.trim() },
  );
  return response.data;
}

/**
 * Fetches the public profile of any user (`GET /users/{id}/public-profile`).
 */
export async function getPublicProfile(
  userId: string,
  signal?: AbortSignal,
): Promise<PublicProfileResponse> {
  const response = await apiClient.get<PublicProfileResponse>(
    `/users/${encodeURIComponent(userId)}/public-profile`,
    { signal },
  );
  return response.data;
}

/**
 * Fetches the authenticated user's profile from the API Gateway (`GET /users/me`).
 */
export async function getCurrentUserProfile(): Promise<UserProfileResponse> {
  const response = await apiClient.get<UserProfileResponseDto>('/users/me');
  return mapUserProfileDto(response.data);
}

/**
 * Updates editable profile fields (`PUT /users/me`) for the authenticated user.
 */
export async function updateCurrentUserProfile(
  payload: UpdateUserProfileRequest,
): Promise<UserProfileResponse> {
  const response = await apiClient.put<UserProfileResponseDto>('/users/me', {
    fullName: payload.fullName.trim(),
    career: payload.career.trim(),
  });
  return mapUserProfileDto(response.data);
}

/**
 * Activates the dual-role `TUTOR` capability (`POST /users/me/tutor-role`) while
 * preserving the `STUDENT` role. Forces an immediate in-memory Keycloak token
 * refresh (`updateToken(-1)`) only when the backend reports `tokenRefreshRequired`,
 * so subsequent API calls carry the updated JWT roles.
 */
export async function activateTutorRole(): Promise<ActivateTutorRoleResponse> {
  const response = await apiClient.post<{
    user: UserProfileResponseDto;
    tokenRefreshRequired: boolean;
    message: string;
  }>('/users/me/tutor-role');
  const data = response.data;

  if (data.tokenRefreshRequired && keycloakClient.authenticated) {
    try {
      await keycloakClient.updateToken(-1);
      syncTokensFromKeycloak();
      await socketIoRealtimeAdapter.refreshAuth();
    } catch {
      // If forced token refresh fails, subsequent requests will re-evaluate session state.
    }
  }

  return {
    ...data,
    user: mapUserProfileDto(data.user),
  };
}
