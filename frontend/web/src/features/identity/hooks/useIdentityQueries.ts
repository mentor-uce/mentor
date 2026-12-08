import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiGatewayError } from '@/services/api';
import {
  activateTutorRole,
  ActivateTutorRoleResponse,
  getCurrentUserProfile,
  registerStudent,
  RegisterStudentRequest,
  RegisterStudentResponse,
  resendVerificationEmail,
  ResendVerificationRequest,
  ResendVerificationResponse,
  updateCurrentUserProfile,
  UpdateUserProfileRequest,
  UserProfileResponse,
} from '../services/identityApi';
import { useAuthStore } from '../store/useAuthStore';

/** Centralized TanStack Query cache keys for the Identity bounded context */
export const identityQueryKeys = {
  all: ['identity'] as const,
  me: () => [...identityQueryKeys.all, 'me'] as const,
};

/**
 * Fetches and caches the authenticated user's profile (`GET /users/me`).
 */
export function useCurrentUserQuery(enabled = true) {
  return useQuery<UserProfileResponse, ApiGatewayError>({
    queryKey: identityQueryKeys.me(),
    queryFn: getCurrentUserProfile,
    enabled,
  });
}

/**
 * Updates editable profile fields (`PUT /users/me`) and synchronizes both
 * TanStack Query cache and the in-memory Zustand `useAuthStore`.
 */
export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();
  const updateUser = useAuthStore((state) => state.updateUser);

  return useMutation<UserProfileResponse, ApiGatewayError, UpdateUserProfileRequest>({
    mutationFn: updateCurrentUserProfile,
    onSuccess: (updatedProfile) => {
      queryClient.setQueryData(identityQueryKeys.me(), updatedProfile);
      updateUser({
        fullName: updatedProfile.fullName,
        career: updatedProfile.career,
        emailVerified: updatedProfile.emailVerified,
        roles: updatedProfile.roles,
      });
    },
  });
}

/**
 * Activates the dual-role `TUTOR` capability (`POST /users/me/tutor-role`),
 * synchronizing updated roles (`STUDENT` + `TUTOR`) into TanStack Query and `useAuthStore`.
 */
export function useActivateTutorRoleMutation() {
  const queryClient = useQueryClient();
  const updateUser = useAuthStore((state) => state.updateUser);

  return useMutation<ActivateTutorRoleResponse, ApiGatewayError, void>({
    mutationFn: activateTutorRole,
    onSuccess: (result) => {
      // Keep the cached profile and the in-memory session in sync so the tutor
      // menu and the profile card update without signing in again.
      queryClient.setQueryData<UserProfileResponse>(
        identityQueryKeys.me(),
        (previous) =>
          previous ? { ...previous, roles: result.roles } : previous,
      );
      updateUser({ roles: result.roles });
    },
  });
}

/**
 * Submits a new UCE student registration request (`POST /auth/register`).
 */
export function useRegisterMutation() {
  return useMutation<
    RegisterStudentResponse,
    ApiGatewayError,
    RegisterStudentRequest
  >({
    mutationFn: registerStudent,
  });
}

/**
 * Triggers a verification email resend (`POST /auth/resend-verification`).
 */
export function useResendVerificationMutation() {
  return useMutation<
    ResendVerificationResponse,
    ApiGatewayError,
    ResendVerificationRequest
  >({
    mutationFn: resendVerificationEmail,
  });
}
