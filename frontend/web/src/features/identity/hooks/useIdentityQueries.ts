import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiGatewayError } from '@/services/api';
import {
  activateTutorRole,
  ActivateTutorRoleResponse,
  getCurrentUserProfile,
  getPublicProfile,
  PublicProfileResponse,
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
import { queryKeys } from '@/app/queryKeys';

/** Centralized TanStack Query cache keys for the Identity bounded context */
export const identityQueryKeys = queryKeys.identity;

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
      queryClient.setQueryData(identityQueryKeys.me(), result.user);
      updateUser({
        roles: result.user.roles,
        emailVerified: result.user.emailVerified,
      });
      // The contract asks the client to reload the profile after refreshing the token.
      void queryClient.invalidateQueries({ queryKey: identityQueryKeys.me() });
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
 * Loads the public profile of a user (`GET /users/{id}/public-profile`).
 * A 404 is not retried because the user will not appear by itself.
 */
export function usePublicProfileQuery(userId: string | undefined) {
  return useQuery<PublicProfileResponse, ApiGatewayError>({
    queryKey: identityQueryKeys.publicProfile(userId ?? ''),
    queryFn: ({ signal }) => getPublicProfile(userId as string, signal),
    enabled: Boolean(userId),
    retry: (count, error) => error.statusCode !== 404 && count < 1,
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
