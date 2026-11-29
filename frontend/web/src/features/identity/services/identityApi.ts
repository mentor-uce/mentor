import { apiClient } from '@/services/api';
import { UserRole } from '../types/auth.types';
import { keycloakClient } from './keycloakClient';
import { syncTokensFromKeycloak } from './tokenMemoryStore';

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
 * Fetches the authenticated user's profile from the API Gateway (`GET /users/me`).
 */
export async function getCurrentUserProfile(): Promise<UserProfileResponse> {
  const response = await apiClient.get<UserProfileResponse>('/users/me');
  return response.data;
}

/**
 * Updates editable profile fields (`PUT /users/me`) for the authenticated user.
 */
export async function updateCurrentUserProfile(
  payload: UpdateUserProfileRequest,
): Promise<UserProfileResponse> {
  const response = await apiClient.put<UserProfileResponse>('/users/me', {
    fullName: payload.fullName.trim(),
    career: payload.career.trim(),
  });
  return response.data;
}

/**
 * Activates the dual-role `TUTOR` capability (`POST /users/me/tutor-role`) while
 * preserving the `STUDENT` role. Forces an immediate in-memory Keycloak token
 * refresh (`updateToken(-1)`) when `tokenRefreshRequired` is true or upon
 * successful role activation so subsequent API calls carry the updated JWT roles.
 */
export async function activateTutorRole(): Promise<ActivateTutorRoleResponse> {
  const response = await apiClient.post<ActivateTutorRoleResponse>(
    '/users/me/tutor-role',
  );
  const data = response.data;

  if ((data.tokenRefreshRequired || true) && keycloakClient.authenticated) {
    try {
      await keycloakClient.updateToken(-1);
      syncTokensFromKeycloak();
    } catch {
      // If forced token refresh fails, subsequent requests will re-evaluate session state.
    }
  }

  return data;
}
