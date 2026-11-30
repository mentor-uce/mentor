import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
} from 'react';
import { runtimeConfig } from '@/config';
import { apiClient, ApiGatewayError } from '@/services/api';
import { AppContext, useAppStore } from '@/store';
import {
  clearTokensInMemory,
  ensureFreshAccessToken,
  getInMemoryAuthSnapshot,
  initKeycloak,
  keycloakClient,
  syncTokensFromKeycloak,
} from '../services';
import { useAuthStore } from '../store/useAuthStore';
import {
  AuthenticatedUser,
  AuthSessionStatus,
  UpdateProfilePayload,
  UserRole,
} from '../types/auth.types';
import { sanitizeRedirectPath, sanitizeSensitiveText } from '../utils';

export interface AuthContextValue {
  user: AuthenticatedUser | null;
  roles: UserRole[];
  status: AuthSessionStatus;
  errorMessage: string | null;
  sessionExpired: boolean;
  isAuthenticated: boolean;
  hasRole: (role: UserRole) => boolean;
  login: (redirectTo?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<boolean>;
  updateUserProfile: (payload: UpdateProfilePayload) => Promise<AuthenticatedUser>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const VALID_ROLES: readonly UserRole[] = ['STUDENT', 'TUTOR', 'ADMIN'];

/**
 * Normalizes raw role strings from JWT claims or backend payloads into
 * official Mentor `UserRole` values, defaulting to `['STUDENT']`.
 */
function normalizeRoles(rawRoles: readonly string[]): UserRole[] {
  const matched = rawRoles
    .map((role) => role.toUpperCase())
    .filter((role): role is UserRole =>
      VALID_ROLES.includes(role as UserRole),
    );
  return matched.length > 0 ? Array.from(new Set(matched)) : ['STUDENT'];
}

/**
 * Maps an active `UserRole` to the corresponding global `AppContext` in `useAppStore`.
 */
function mapRoleToAppContext(role: UserRole): AppContext {
  switch (role) {
    case 'ADMIN':
      return 'admin';
    case 'TUTOR':
      return 'tutor';
    case 'STUDENT':
    default:
      return 'student';
  }
}

/**
 * Strips transient OIDC authorization callback query parameters (`code`, `state`,
 * `session_state`, `iss`) from the address bar after Keycloak processes them.
 */
function cleanOidcCallbackParams(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  const oidcParams = ['code', 'state', 'session_state', 'iss'];
  let modified = false;

  for (const param of oidcParams) {
    if (url.searchParams.has(param)) {
      url.searchParams.delete(param);
      modified = true;
    }
  }

  if (modified) {
    const cleanSearch = url.searchParams.toString();
    const nextUrl = `${url.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${url.hash}`;
    window.history.replaceState({}, '', nextUrl);
  }
}

/**
 * Builds an `AuthenticatedUser` from backend `/users/me` when available,
 * gracefully falling back to decoded Keycloak token claims if the backend
 * is offline during local frontend development.
 */
async function loadAuthenticatedProfile(): Promise<AuthenticatedUser> {
  const tokenSnapshot = getInMemoryAuthSnapshot();
  const tokenClaims = (keycloakClient.tokenParsed ?? {}) as Record<string, unknown>;
  const fallbackRoles = normalizeRoles(tokenSnapshot.roles);

  const fallbackUser: AuthenticatedUser = {
    id: String(tokenClaims.sub ?? 'local-user'),
    email: String(tokenClaims.email ?? 'usuario@uce.edu.ec'),
    fullName: String(tokenClaims.name ?? tokenClaims.preferred_username ?? 'Usuario UCE'),
    career: String(tokenClaims.career ?? 'Universidad Central del Ecuador'),
    emailVerified: Boolean(tokenClaims.email_verified ?? true),
    roles: fallbackRoles,
    activeRole: fallbackRoles.includes('ADMIN')
      ? 'ADMIN'
      : fallbackRoles.includes('TUTOR')
        ? 'TUTOR'
        : 'STUDENT',
  };

  try {
    const response = await apiClient.get<Partial<AuthenticatedUser>>('/users/me');
    const data = response.data;
    const roles = data.roles ? normalizeRoles(data.roles) : fallbackRoles;
    const activeRole =
      data.activeRole && roles.includes(data.activeRole)
        ? data.activeRole
        : roles[0];

    return {
      id: data.id ?? fallbackUser.id,
      email: data.email ?? fallbackUser.email,
      fullName: data.fullName ?? fallbackUser.fullName,
      career: data.career ?? fallbackUser.career,
      emailVerified: data.emailVerified ?? fallbackUser.emailVerified,
      roles,
      activeRole,
    };
  } catch (error) {
    // Only surface explicit authentication/authorization rejections (401/403);
    // fall back to Keycloak JWT claims if the backend `/users/me` endpoint
    // is offline or not yet implemented (404) in the current environment.
    if (
      error instanceof ApiGatewayError &&
      (error.statusCode === 401 || error.statusCode === 403)
    ) {
      throw error;
    }
    return fallbackUser;
  }
}

/**
 * AuthProvider
 *
 * Manages the Keycloak OIDC + PKCE session lifecycle across the Mentor Web SPA (MEN-28):
 * - Initializes the singleton `keycloakClient` on mount (processing `code` and `state`
 *   without exposing tokens in URLs or logs)
 * - Stores tokens strictly in memory via `tokenMemoryStore`
 * - Loads the user profile from the backend and synchronizes `useAuthStore` + `useAppStore`
 * - Exposes `login`, `logout`, `refreshSession`, and `updateUserProfile` via `useAuth()`
 */
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const user = useAuthStore((state) => state.user);
  const roles = useAuthStore((state) => state.roles);
  const status = useAuthStore((state) => state.status);
  const errorMessage = useAuthStore((state) => state.errorMessage);
  const sessionExpired = useAuthStore((state) => state.sessionExpired);
  const hasRole = useAuthStore((state) => state.hasRole);

  const setSession = useAuthStore((state) => state.setSession);
  const clearSession = useAuthStore((state) => state.clearSession);
  const markSessionExpired = useAuthStore((state) => state.markSessionExpired);
  const setStatus = useAuthStore((state) => state.setStatus);
  const setError = useAuthStore((state) => state.setError);
  const updateUser = useAuthStore((state) => state.updateUser);
  const setActiveContext = useAppStore((state) => state.setActiveContext);

  useEffect(() => {
    let isMounted = true;

    const handleTokenExpired = async () => {
      const refreshedToken = await ensureFreshAccessToken(30);
      if (!isMounted) return;

      if (!refreshedToken) {
        clearTokensInMemory();
        markSessionExpired();
        setActiveContext('public');
      }
    };

    keycloakClient.onTokenExpired = () => {
      void handleTokenExpired();
    };

    const bootstrapSession = async () => {
      try {
        const authenticated = await initKeycloak();
        if (!isMounted) return;

        if (!authenticated) {
          clearTokensInMemory();
          clearSession();
          setActiveContext('public');
          return;
        }

        syncTokensFromKeycloak();
        const profile = await loadAuthenticatedProfile();
        if (!isMounted) return;

        setSession(profile);
        setActiveContext(mapRoleToAppContext(profile.activeRole));
      } catch (err) {
        if (!isMounted) return;
        clearTokensInMemory();
        setActiveContext('public');
        const rawMessage =
          err instanceof Error
            ? err.message
            : 'No se pudo inicializar la sesión institucional.';
        setError(sanitizeSensitiveText(rawMessage));
      } finally {
        cleanOidcCallbackParams();
      }
    };

    void bootstrapSession();

    return () => {
      isMounted = false;
      keycloakClient.onTokenExpired = undefined;
    };
  }, [clearSession, markSessionExpired, setActiveContext, setError, setSession]);

  const login = useCallback(async (redirectTo?: string) => {
    const safePath = sanitizeRedirectPath(redirectTo, '/dashboard');
    const redirectUri = `${runtimeConfig.appUrl.replace(/\/+$/, '')}${safePath}`;
    await keycloakClient.login({ redirectUri });
  }, []);

  const logout = useCallback(async () => {
    clearTokensInMemory();
    clearSession();
    setActiveContext('public');
    await keycloakClient.logout({
      redirectUri: runtimeConfig.landingUrl,
    });
  }, [clearSession, setActiveContext]);

  const refreshSession = useCallback(async (): Promise<boolean> => {
    const token = await ensureFreshAccessToken(30);
    if (!token) {
      markSessionExpired();
      setActiveContext('public');
      return false;
    }

    const profile = await loadAuthenticatedProfile();
    setSession(profile);
    setActiveContext(mapRoleToAppContext(profile.activeRole));
    return true;
  }, [markSessionExpired, setActiveContext, setSession]);

  const updateUserProfile = useCallback(
    async (payload: UpdateProfilePayload): Promise<AuthenticatedUser> => {
      const current = useAuthStore.getState().user;
      if (!current) {
        setStatus('unauthenticated');
        throw new Error('No active authenticated user session.');
      }

      try {
        const response = await apiClient.patch<Partial<AuthenticatedUser>>(
          '/users/me',
          payload,
        );
        const updated: AuthenticatedUser = { ...current, ...response.data };
        updateUser(updated);
        return updated;
      } catch (error) {
        if (error instanceof ApiGatewayError && error.isNetworkError) {
          const updated: AuthenticatedUser = { ...current, ...payload };
          updateUser(updated);
          return updated;
        }
        throw error;
      }
    },
    [setStatus, updateUser],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      roles,
      status,
      errorMessage,
      sessionExpired,
      isAuthenticated: status === 'authenticated' && user !== null,
      hasRole,
      login,
      logout,
      refreshSession,
      updateUserProfile,
    }),
    [
      user,
      roles,
      status,
      errorMessage,
      sessionExpired,
      hasRole,
      login,
      logout,
      refreshSession,
      updateUserProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

/**
 * Hook providing access to the Keycloak OIDC session state and actions.
 * Must be called inside `<AuthProvider>`.
 */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
