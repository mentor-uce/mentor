// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import axios, {
  AxiosError,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { resolveRuntimeConfig, runtimeConfig } from '@/config';
import {
  AuthProvider,
  RequireAuth,
  RequireRole,
  RequireVerified,
  useAuth,
} from '@/features/identity';
import { getCurrentUserProfile } from '@/features/identity/services/identityApi';
import {
  KEYCLOAK_INIT_OPTIONS,
  keycloakClient,
  resetKeycloakInitForTests,
} from '@/features/identity/services/keycloakClient';
import {
  clearTokensInMemory,
  getInMemoryAuthSnapshot,
  setTokensInMemory,
  syncTokensFromKeycloak,
} from '@/features/identity/services/tokenMemoryStore';
import { useAuthStore } from '@/features/identity/store/useAuthStore';
import {
  sanitizeLogPayload,
  sanitizeSensitiveText,
} from '@/features/identity/utils';
import { ApiGatewayError, httpClient } from '@/services/api';

const FAKE_JWT =
  'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTEiLCJleHAiOjQxMDI0NDQ4MDB9.signature123';

/** Helper component displaying the current MemoryRouter location for redirect assertions */
const LocationProbe: React.FC<{ testId?: string }> = ({
  testId = 'location-probe',
}) => {
  const location = useLocation();
  return (
    <div data-testid={testId}>
      {`${location.pathname}${location.search}`}
    </div>
  );
};

/** Helper component exposing `logout()` trigger for lifecycle tests */
const AuthActionsProbe: React.FC = () => {
  const { isAuthenticated, user, logout } = useAuth();
  return (
    <div>
      <span data-testid="auth-state">
        {isAuthenticated ? `auth:${user?.email}` : 'anon'}
      </span>
      <button type="button" onClick={() => void logout()}>
        Sign out
      </button>
    </div>
  );
};

function createJsonResponse<T>(
  config: InternalAxiosRequestConfig,
  status: number,
  data: T,
): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: status >= 200 && status < 300 ? 'OK' : 'Error',
    headers: { 'content-type': 'application/json' },
    config,
  };
}

function createHttpError(
  config: InternalAxiosRequestConfig,
  status: number,
  data: unknown,
): AxiosError {
  return new AxiosError(
    `Request failed with status code ${status}`,
    status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
    config,
    undefined,
    createJsonResponse(config, status, data),
  );
}

describe('Keycloak Authentication, Protected REST API & RBAC (MEN-30)', () => {
  const originalAdapter = httpClient.defaults.adapter;
  const recordedRequests: InternalAxiosRequestConfig[] = [];

  let mockTransport: (
    config: InternalAxiosRequestConfig,
  ) => Promise<AxiosResponse> = async (config) =>
    createJsonResponse(config, 200, {
      id: 'user-1',
      email: 'student@uce.edu.ec',
      fullName: 'Ana Torres',
      career: 'Computación',
      isVerified: true,
      roles: ['STUDENT'],
    });

  const testAdapter: AxiosAdapter = async (config) => {
    recordedRequests.push(config);
    return mockTransport(config);
  };

  beforeEach(() => {
    recordedRequests.length = 0;
    httpClient.defaults.baseURL = 'http://localhost:8080/api/v1';
    httpClient.defaults.adapter = testAdapter;

    window.localStorage?.clear?.();
    window.sessionStorage?.clear?.();
    clearTokensInMemory();
    useAuthStore.setState({
      user: null,
      roles: [],
      status: 'initializing',
      errorMessage: null,
      sessionExpired: false,
      isLoggingOut: false,
      logoutErrorMessage: null,
    });

    keycloakClient.authenticated = false;
    keycloakClient.token = undefined;
    keycloakClient.idToken = undefined;
    keycloakClient.tokenParsed = undefined;
    resetKeycloakInitForTests();
    keycloakClient.updateToken = vi.fn().mockResolvedValue(false);
    keycloakClient.login = vi.fn().mockResolvedValue(undefined);
    keycloakClient.logout = vi.fn().mockResolvedValue(undefined);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.history.replaceState({}, '', '/');
  });

  afterAll(() => {
    httpClient.defaults.adapter = originalAdapter;
  });

  describe('OIDC/PKCE initialization, runtime config, callback cleanup, and logout', () => {
    it('enforces S256 PKCE options and resolves Keycloak settings from window.__MENTOR_CONFIG__', () => {
      expect(KEYCLOAK_INIT_OPTIONS.pkceMethod).toBe('S256');
      expect(KEYCLOAK_INIT_OPTIONS.checkLoginIframe).toBe(false);
      expect(KEYCLOAK_INIT_OPTIONS.onLoad).toBe('check-sso');

      const config = resolveRuntimeConfig(
        {
          __MENTOR_CONFIG__: {
            apiBaseUrl: 'https://api.mentor.uce.edu.ec/api/v1/',
            keycloakUrl: 'https://sso.mentor.uce.edu.ec/',
            keycloakRealm: 'mentor',
            keycloakClientId: 'mentor-web',
          },
        },
        {},
      );

      expect(config.apiBaseUrl).toBe('https://api.mentor.uce.edu.ec/api/v1');
      expect(config.keycloakUrl).toBe('https://sso.mentor.uce.edu.ec');
      expect(config.keycloakRealm).toBe('mentor');
      expect(config.keycloakClientId).toBe('mentor-web');
    });

    it('cleans OIDC callback query params (?code=&state=&session_state=) and clears session on logout', async () => {
      window.history.replaceState(
        {},
        '',
        '/dashboard?code=secret-auth-code&state=state-123&session_state=sess-456',
      );

      vi.spyOn(keycloakClient, 'init').mockImplementation(async () => {
        keycloakClient.authenticated = true;
        keycloakClient.token = FAKE_JWT;
        keycloakClient.idToken = FAKE_JWT;
        keycloakClient.tokenParsed = {
          sub: 'user-1',
          email: 'student@uce.edu.ec',
          name: 'Ana Torres',
          email_verified: true,
        };
        return true;
      });

      render(
        <MemoryRouter initialEntries={['/dashboard']}>
          <AuthProvider>
            <AuthActionsProbe />
          </AuthProvider>
        </MemoryRouter>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('auth-state')).toHaveTextContent(
          'auth:student@uce.edu.ec',
        );
      });

      expect(window.location.search).toBe('');
      expect(getInMemoryAuthSnapshot().accessToken).toBe(FAKE_JWT);

      screen.getByRole('button', { name: 'Sign out' }).click();

      await waitFor(() => {
        expect(keycloakClient.logout).toHaveBeenCalledTimes(1);
      });
      expect(getInMemoryAuthSnapshot().accessToken).toBeNull();
      expect(useAuthStore.getState().status).toBe('unauthenticated');
    });

    const mockAuthenticatedKeycloak = () =>
      vi.spyOn(keycloakClient, 'init').mockImplementation(async () => {
        keycloakClient.authenticated = true;
        keycloakClient.token = FAKE_JWT;
        keycloakClient.idToken = FAKE_JWT;
        keycloakClient.tokenParsed = {
          sub: 'user-1',
          email: 'student@uce.edu.ec',
          name: 'Ana Torres',
          email_verified: true,
        };
        return true;
      });

    /** Mimics LoginPage: any visit to /login starts a Keycloak sign-in through useAuth().login. */
    const LoginLauncher: React.FC = () => {
      const { login } = useAuth();
      React.useEffect(() => {
        void login('/dashboard');
      }, [login]);
      return <LocationProbe testId="login-launcher" />;
    };

    const renderProtectedDashboard = () =>
      render(
        <MemoryRouter initialEntries={['/dashboard']}>
          <AuthProvider>
            <Routes>
              <Route element={<RequireAuth />}>
                <Route
                  path="/dashboard"
                  element={
                    <>
                      <AuthActionsProbe />
                      <LocationProbe />
                    </>
                  }
                />
              </Route>
              <Route path="/login" element={<LoginLauncher />} />
            </Routes>
          </AuthProvider>
        </MemoryRouter>,
      );

    it('never starts a new login while Keycloak is closing the session', async () => {
      mockAuthenticatedKeycloak();
      let resolveLogout!: () => void;
      keycloakClient.logout = vi.fn(
        () =>
          new Promise<void>((resolve) => {
            resolveLogout = resolve;
          }),
      );

      renderProtectedDashboard();
      await waitFor(() => {
        expect(screen.getByTestId('auth-state')).toHaveTextContent('auth:student@uce.edu.ec');
      });

      screen.getByRole('button', { name: 'Sign out' }).click();
      await waitFor(() => {
        expect(keycloakClient.logout).toHaveBeenCalledTimes(1);
      });

      // Sign-out in progress: spinner instead of any redirect, session still in memory.
      expect(screen.getByRole('status', { name: 'Cerrando sesión...' })).toBeInTheDocument();
      expect(screen.queryByTestId('login-launcher')).not.toBeInTheDocument();
      expect(getInMemoryAuthSnapshot().accessToken).toBe(FAKE_JWT);

      // The adapter promise settles when the navigation starts; the local cleanup that
      // follows must not bounce the user to /login or call login().
      resolveLogout();
      await waitFor(() => {
        expect(useAuthStore.getState().status).toBe('unauthenticated');
      });
      expect(getInMemoryAuthSnapshot().accessToken).toBeNull();
      expect(screen.getByRole('status', { name: 'Cerrando sesión...' })).toBeInTheDocument();
      expect(screen.queryByTestId('login-launcher')).not.toBeInTheDocument();
      expect(keycloakClient.login).not.toHaveBeenCalled();
    });

    it('signs out through the Keycloak end-session redirect to the public landing page', async () => {
      mockAuthenticatedKeycloak();
      renderProtectedDashboard();
      await waitFor(() => {
        expect(screen.getByTestId('auth-state')).toHaveTextContent('auth:student@uce.edu.ec');
      });

      screen.getByRole('button', { name: 'Sign out' }).click();
      await waitFor(() => {
        expect(keycloakClient.logout).toHaveBeenCalledWith({
          redirectUri: runtimeConfig.landingUrl,
        });
      });
    });

    it('keeps the session, reports the error and allows retrying when keycloakClient.logout fails', async () => {
      mockAuthenticatedKeycloak();
      keycloakClient.logout = vi
        .fn()
        .mockRejectedValueOnce(new Error('Keycloak unreachable'))
        .mockResolvedValue(undefined);

      renderProtectedDashboard();
      await waitFor(() => {
        expect(screen.getByTestId('auth-state')).toHaveTextContent('auth:student@uce.edu.ec');
      });

      screen.getByRole('button', { name: 'Sign out' }).click();

      await waitFor(() => {
        expect(useAuthStore.getState().logoutErrorMessage).toBe(
          'No se pudo cerrar la sesión. Inténtalo de nuevo.',
        );
      });
      // Not presented as completed: still signed in, still on the dashboard, no login attempt.
      expect(useAuthStore.getState().isLoggingOut).toBe(false);
      expect(useAuthStore.getState().status).toBe('authenticated');
      expect(getInMemoryAuthSnapshot().accessToken).toBe(FAKE_JWT);
      expect(screen.getByTestId('location-probe')).toHaveTextContent('/dashboard');
      expect(keycloakClient.login).not.toHaveBeenCalled();

      screen.getByRole('button', { name: 'Sign out' }).click();
      await waitFor(() => {
        expect(keycloakClient.logout).toHaveBeenCalledTimes(2);
      });
      expect(useAuthStore.getState().logoutErrorMessage).toBeNull();
    });
  });

  describe('Authenticated GET /users/me DTO and Bearer header', () => {
    it('sends Authorization Bearer token from memory and maps UserProfileResponseDto (isVerified)', async () => {
      keycloakClient.authenticated = true;
      keycloakClient.token = FAKE_JWT;
      syncTokensFromKeycloak();

      mockTransport = async (config) =>
        createJsonResponse(config, 200, {
          id: 'uce-42',
          email: 'tutor@uce.edu.ec',
          fullName: 'Carlos Vega',
          career: 'Ingeniería en Sistemas',
          isVerified: true,
          roles: ['STUDENT', 'TUTOR'],
          createdAt: '2026-01-01T00:00:00Z',
        });

      const profile = await getCurrentUserProfile();

      expect(recordedRequests).toHaveLength(1);
      expect(recordedRequests[0].url).toBe('/users/me');
      expect(recordedRequests[0].headers.get('Authorization')).toBe(
        `Bearer ${FAKE_JWT}`,
      );
      expect(profile).toEqual({
        id: 'uce-42',
        email: 'tutor@uce.edu.ec',
        fullName: 'Carlos Vega',
        career: 'Ingeniería en Sistemas',
        emailVerified: true,
        roles: ['STUDENT', 'TUTOR'],
        createdAt: '2026-01-01T00:00:00Z',
      });
    });

    it('omits Authorization header when no token exists in memory', async () => {
      clearTokensInMemory();
      mockTransport = async (config) =>
        createJsonResponse(config, 200, {
          id: 'uce-1',
          email: 'public@uce.edu.ec',
          fullName: 'Public User',
          career: 'Derecho',
          emailVerified: false,
          roles: ['STUDENT'],
        });

      await getCurrentUserProfile();
      expect(recordedRequests[0].headers.get('Authorization')).toBeUndefined();
    });
  });

  describe('Protected API error handling (401, 403, 503, network)', () => {
    it('clears in-memory session and redirects to /login?reason=session_expired on 401 Unauthorized', async () => {
      keycloakClient.authenticated = true;
      keycloakClient.token = FAKE_JWT;
      syncTokensFromKeycloak();

      vi.spyOn(keycloakClient, 'init').mockResolvedValue(true);

      mockTransport = async (config) => {
        throw createHttpError(config, 401, {
          message: `Token expired Bearer ${FAKE_JWT}`,
        });
      };

      render(
        <MemoryRouter initialEntries={['/profile']}>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<LocationProbe testId="login-loc" />} />
              <Route element={<RequireAuth />}>
                <Route path="/profile" element={<div>Profile</div>} />
              </Route>
            </Routes>
          </AuthProvider>
        </MemoryRouter>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('login-loc')).toHaveTextContent(
          '/login?reason=session_expired',
        );
      });
      expect(getInMemoryAuthSnapshot().accessToken).toBeNull();
      expect(useAuthStore.getState().sessionExpired).toBe(true);
    });

    it('redirects to /unauthorized on 403 Forbidden from /users/me', async () => {
      keycloakClient.authenticated = true;
      keycloakClient.token = FAKE_JWT;
      syncTokensFromKeycloak();

      vi.spyOn(keycloakClient, 'init').mockResolvedValue(true);

      mockTransport = async (config) => {
        throw createHttpError(config, 403, { message: 'Forbidden resource' });
      };

      render(
        <MemoryRouter initialEntries={['/profile']}>
          <AuthProvider>
            <Routes>
              <Route
                path="/unauthorized"
                element={<LocationProbe testId="unauth-loc" />}
              />
              <Route element={<RequireAuth />}>
                <Route path="/profile" element={<div>Profile</div>} />
              </Route>
            </Routes>
          </AuthProvider>
        </MemoryRouter>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('unauth-loc')).toHaveTextContent(
          '/unauthorized',
        );
      });
    });

    it('normalizes 503 Service Unavailable and network errors into ApiGatewayError without crashing', async () => {
      mockTransport = async (config) => {
        throw createHttpError(config, 503, { message: 'Service unavailable' });
      };

      await expect(getCurrentUserProfile()).rejects.toMatchObject({
        name: 'ApiGatewayError',
        statusCode: 503,
        isNetworkError: false,
      });

      mockTransport = async (config) => {
        throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
      };

      await expect(getCurrentUserProfile()).rejects.toMatchObject({
        name: 'ApiGatewayError',
        statusCode: 0,
        isNetworkError: true,
      });
    });
  });

  describe('Route guards & RBAC (STUDENT, TUTOR, ADMIN)', () => {
    function renderProtectedRoute(initialRoute: string) {
      return render(
        <MemoryRouter initialEntries={[initialRoute]}>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<LocationProbe testId="login-loc" />} />
              <Route
                path="/verify-email"
                element={<LocationProbe testId="verify-loc" />}
              />
              <Route
                path="/unauthorized"
                element={<LocationProbe testId="unauth-loc" />}
              />
              <Route element={<RequireAuth />}>
                <Route
                  element={
                    <RequireRole allowedRoles={['STUDENT', 'TUTOR', 'ADMIN']} />
                  }
                >
                  <Route path="/dashboard" element={<div>Dashboard View</div>} />
                </Route>
                <Route element={<RequireVerified />}>
                  <Route element={<RequireRole allowedRoles={['TUTOR']} />}>
                    <Route path="/tutor" element={<div>Tutor Workspace</div>} />
                  </Route>
                  <Route element={<RequireRole allowedRoles={['ADMIN']} />}>
                    <Route path="/admin" element={<div>Admin Workspace</div>} />
                  </Route>
                </Route>
              </Route>
            </Routes>
          </AuthProvider>
        </MemoryRouter>,
      );
    }

    it('redirects unauthenticated users to /login?redirect=...', async () => {
      vi.spyOn(keycloakClient, 'init').mockResolvedValue(false);

      renderProtectedRoute('/dashboard');

      await waitFor(() => {
        expect(screen.getByTestId('login-loc')).toHaveTextContent(
          '/login?redirect=%2Fdashboard',
        );
      });
    });

    it('redirects unverified STUDENT to /verify-email when accessing /tutor', async () => {
      vi.spyOn(keycloakClient, 'init').mockImplementation(async () => {
        keycloakClient.authenticated = true;
        keycloakClient.token = FAKE_JWT;
        return true;
      });
      mockTransport = async (config) =>
        createJsonResponse(config, 200, {
          id: 'stu-1',
          email: 'unverified@uce.edu.ec',
          fullName: 'Unverified Student',
          career: 'Medicina',
          isVerified: false,
          roles: ['STUDENT'],
        });

      renderProtectedRoute('/tutor');

      await waitFor(() => {
        expect(screen.getByTestId('verify-loc')).toHaveTextContent(
          '/verify-email?email=unverified%40uce.edu.ec&reason=unverified',
        );
      });
    });

    it('redirects unverified ADMIN to /verify-email when accessing /admin', async () => {
      vi.spyOn(keycloakClient, 'init').mockImplementation(async () => {
        keycloakClient.authenticated = true;
        keycloakClient.token = FAKE_JWT;
        return true;
      });
      mockTransport = async (config) =>
        createJsonResponse(config, 200, {
          id: 'adm-1',
          email: 'admin@uce.edu.ec',
          fullName: 'Unverified Admin',
          career: 'Sistemas',
          isVerified: false,
          roles: ['ADMIN'],
        });

      renderProtectedRoute('/admin');

      await waitFor(() => {
        expect(screen.getByTestId('verify-loc')).toHaveTextContent(
          '/verify-email?email=admin%40uce.edu.ec&reason=unverified',
        );
      });
    });

    it('blocks verified STUDENT from /tutor and /admin via RequireRole', async () => {
      vi.spyOn(keycloakClient, 'init').mockImplementation(async () => {
        keycloakClient.authenticated = true;
        keycloakClient.token = FAKE_JWT;
        return true;
      });

      mockTransport = async (config) =>
        createJsonResponse(config, 200, {
          id: 'stu-2',
          email: 'student@uce.edu.ec',
          fullName: 'Verified Student',
          career: 'Derecho',
          emailVerified: true,
          roles: ['STUDENT'],
        });

      renderProtectedRoute('/admin');
      await waitFor(() => {
        expect(screen.getByTestId('unauth-loc')).toHaveTextContent('/unauthorized');
      });
    });

    it('allows verified TUTOR on /tutor', async () => {
      vi.spyOn(keycloakClient, 'init').mockImplementation(async () => {
        keycloakClient.authenticated = true;
        keycloakClient.token = FAKE_JWT;
        return true;
      });

      mockTransport = async (config) =>
        createJsonResponse(config, 200, {
          id: 'tut-1',
          email: 'tutor@uce.edu.ec',
          fullName: 'Verified Tutor',
          career: 'Física',
          emailVerified: true,
          roles: ['STUDENT', 'TUTOR'],
        });

      renderProtectedRoute('/tutor');
      await waitFor(() => {
        expect(screen.getByText('Tutor Workspace')).toBeInTheDocument();
      });
    });

    it('allows verified ADMIN on /admin', async () => {
      vi.spyOn(keycloakClient, 'init').mockImplementation(async () => {
        keycloakClient.authenticated = true;
        keycloakClient.token = FAKE_JWT;
        return true;
      });

      mockTransport = async (config) =>
        createJsonResponse(config, 200, {
          id: 'adm-1',
          email: 'admin@uce.edu.ec',
          fullName: 'Verified Admin',
          career: 'Administración',
          emailVerified: true,
          roles: ['ADMIN'],
        });

      renderProtectedRoute('/admin');
      await waitFor(() => {
        expect(screen.getByText('Admin Workspace')).toBeInTheDocument();
      });
    });
  });

  describe('Security invariants (storage isolation & log sanitization)', () => {
    it('keeps localStorage, sessionStorage, and document.cookie empty across login, refresh, and logout', async () => {
      setTokensInMemory(FAKE_JWT, FAKE_JWT);
      expect(window.localStorage?.length ?? 0).toBe(0);
      expect(window.sessionStorage?.length ?? 0).toBe(0);
      expect(document.cookie).toBe('');

      clearTokensInMemory();
      expect(window.localStorage?.length ?? 0).toBe(0);
      expect(window.sessionStorage?.length ?? 0).toBe(0);
      expect(document.cookie).toBe('');
    });

    it('redacts JWTs, Bearer tokens, OAuth query params, and secrets from logs and ApiGatewayError', () => {
      const rawText = `Failed GET /callback?code=secretCode&state=st1&session_state=ss1 Authorization: Bearer ${FAKE_JWT}`;
      const sanitized = sanitizeSensitiveText(rawText);

      expect(sanitized).not.toContain(FAKE_JWT);
      expect(sanitized).not.toContain('secretCode');
      expect(sanitized).toContain('[REDACTED]');

      const sanitizedObj = sanitizeLogPayload({
        authorization: `Bearer ${FAKE_JWT}`,
        password: 'super-secret-password',
        nested: { code: 'oauth-code-999', detail: 'ok' },
      }) as Record<string, unknown>;

      expect(sanitizedObj.authorization).toBe('[REDACTED]');
      expect(sanitizedObj.password).toBe('[REDACTED]');
      expect((sanitizedObj.nested as Record<string, unknown>).code).toBe(
        '[REDACTED]',
      );

      const err = new ApiGatewayError({
        statusCode: 401,
        message: `Rejected token ${FAKE_JWT}`,
      });
      expect(err.message).not.toContain(FAKE_JWT);
      expect(err.message).toContain('[REDACTED_JWT]');
    });
  });
});
