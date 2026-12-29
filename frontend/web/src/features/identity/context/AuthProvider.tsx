import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { socketIoRealtimeAdapter } from '@/adapters';
import { runtimeConfig } from '@/config';
import {
  apiClient,
  ApiGatewayError,
  setAuthFailureHandler,
  type UserProfileResponseDto,
} from '@/services/api';
import { AppContext, useAppStore } from '@/store';
import {
  clearTokensInMemory,
  ensureFreshAccessToken,
  getInMemoryAuthSnapshot,
  initKeycloak,
  keycloakClient,
  resolvePostLogoutUri,
  resolveReturnOrigin,
  syncTokensFromKeycloak,
} from '../services';
import {
  mapUserProfileDto,
  normalizeUserRoles,
} from '../services/identityApi';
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
  isLoggingOut: boolean;
  logoutErrorMessage: string | null;
  isAuthenticated: boolean;
  hasRole: (role: UserRole) => boolean;
  login: (redirectTo?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<boolean>;
  updateUserProfile: (payload: UpdateProfilePayload) => Promise<AuthenticatedUser>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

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
  const fallbackRoles = normalizeUserRoles(tokenSnapshot.roles);

  const fallbackUser: AuthenticatedUser = {
    id: String(tokenClaims.sub ?? 'local-user'),
    email: String(tokenClaims.email ?? 'usuario@uce.edu.ec'),
    fullName: String(tokenClaims.name ?? tokenClaims.preferred_username ?? 'Usuario UCE'),
    career: String(tokenClaims.career ?? 'Universidad Central del Ecuador'),
    emailVerified: Boolean(tokenClaims.email_verified ?? false),
    roles: fallbackRoles,
    activeRole: fallbackRoles.includes('ADMIN')
      ? 'ADMIN'
      : fallbackRoles.includes('TUTOR')
        ? 'TUTOR'
        : 'STUDENT',
  };

  try {
    const response = await apiClient.get<UserProfileResponseDto>('/users/me');
    const data = response.data;
    const mapped = mapUserProfileDto(data, fallbackUser);
    const activeRoleCandidate = data.activeRole?.toUpperCase() as UserRole | undefined;
    const activeRole =
      activeRoleCandidate && mapped.roles.includes(activeRoleCandidate)
        ? activeRoleCandidate
        : mapped.roles[0];

    return {
      id: mapped.id,
      email: mapped.email,
      fullName: mapped.fullName,
      career: mapped.career,
      emailVerified: mapped.emailVerified,
      roles: mapped.roles,
      activeRole,
    };
  } catch (error) {
    // Surface explicit 401/403 rejections; gracefully fall back to Keycloak JWT
    // claims when the gateway or /users/me endpoint is unavailable (503 / 404 / network).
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
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const roles = useAuthStore((state) => state.roles);
  const status = useAuthStore((state) => state.status);
  const errorMessage = useAuthStore((state) => state.errorMessage);
  const sessionExpired = useAuthStore((state) => state.sessionExpired);
  const isLoggingOut = useAuthStore((state) => state.isLoggingOut);
  const logoutErrorMessage = useAuthStore((state) => state.logoutErrorMessage);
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
        socketIoRealtimeAdapter.disconnect();
        clearTokensInMemory();
        markSessionExpired();
        setActiveContext('public');
        return;
      }

      void socketIoRealtimeAdapter.refreshAuth();
    };

    keycloakClient.onTokenExpired = () => {
      void handleTokenExpired();
    };

    setAuthFailureHandler((statusCode) => {
      if (!isMounted) return;
      if (statusCode === 401) {
        socketIoRealtimeAdapter.disconnect();
        clearTokensInMemory();
        markSessionExpired();
        setActiveContext('public');
        navigate('/login?reason=session_expired', { replace: true });
      } else if (statusCode === 403) {
        navigate('/unauthorized', { replace: true });
      }
    });

    const bootstrapSession = async () => {
      try {
        const authenticated = await initKeycloak();
        if (!isMounted) return;

        if (!authenticated) {
          socketIoRealtimeAdapter.disconnect();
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
        void socketIoRealtimeAdapter.connect();
      } catch (err) {
        if (!isMounted) return;
        socketIoRealtimeAdapter.disconnect();
        clearTokensInMemory();
        setActiveContext('public');
        if (err instanceof ApiGatewayError && err.statusCode === 401) {
          markSessionExpired();
          return;
        }
        if (err instanceof ApiGatewayError && err.statusCode === 403) {
          clearSession();
          navigate('/unauthorized', { replace: true });
          return;
        }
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
      setAuthFailureHandler(null);
    };
  }, [clearSession, markSessionExpired, navigate, setActiveContext, setError, setSession]);

  const login = useCallback(async (redirectTo?: string) => {
    // A sign-in started while Keycloak is still closing the session would reuse it.
    if (useAuthStore.getState().isLoggingOut) return;
    const safePath = sanitizeRedirectPath(redirectTo, '/dashboard');
    const redirectUri = `${resolveReturnOrigin(runtimeConfig.appUrl)}${safePath}`;
    await keycloakClient.login({ redirectUri });
  }, []);

  const logout = useCallback(async () => {
    if (useAuthStore.getState().isLoggingOut) return;
    useAuthStore.getState().beginLogout();
    socketIoRealtimeAdapter.disconnect();
    try {
      // Ends the Keycloak SSO session through the OIDC end-session endpoint
      // (`post_logout_redirect_uri` = public landing page). The promise can settle as soon
      // as the navigation starts, so `isLoggingOut` stays true until the page unloads.
      await keycloakClient.logout({ redirectUri: resolvePostLogoutUri(runtimeConfig.landingUrl) });
    } catch {
      // Not completed: keep the session and let the user retry instead of faking a sign-out.
      useAuthStore
        .getState()
        .failLogout('No se pudo cerrar la sesión. Inténtalo de nuevo.');
      void socketIoRealtimeAdapter.connect();
      return;
    }
    if (typeof keycloakClient.clearToken === 'function') {
      keycloakClient.clearToken();
    }
    clearTokensInMemory();
    clearSession();
    setActiveContext('public');
  }, [clearSession, setActiveContext]);

  const refreshSession = useCallback(async (): Promise<boolean> => {
    const token = await ensureFreshAccessToken(30);
    if (!token) {
      socketIoRealtimeAdapter.disconnect();
      markSessionExpired();
      setActiveContext('public');
      return false;
    }

    const profile = await loadAuthenticatedProfile();
    setSession(profile);
    setActiveContext(mapRoleToAppContext(profile.activeRole));
    void socketIoRealtimeAdapter.refreshAuth();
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
      isLoggingOut,
      logoutErrorMessage,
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
      isLoggingOut,
      logoutErrorMessage,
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
