// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import {
  AxiosError,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/features/identity';
import {
  keycloakClient,
  resetKeycloakInitForTests,
} from '@/features/identity/services/keycloakClient';
import { clearTokensInMemory } from '@/features/identity/services/tokenMemoryStore';
import { useAuthStore } from '@/features/identity/store/useAuthStore';
import { ProfilePage } from '@/pages/profile/ProfilePage';
import { httpClient } from '@/services/api';

const FAKE_JWT =
  'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTEiLCJleHAiOjQxMDI0NDQ4MDB9.signature123';

const PROFILE = {
  id: 'user-1',
  email: 'student@uce.edu.ec',
  fullName: 'Ana Torres',
  career: 'Computing',
  emailVerified: true,
  roles: ['STUDENT'],
  createdAt: '2026-01-01T00:00:00Z',
};

const LocationProbe: React.FC = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

function response(config: InternalAxiosRequestConfig, status: number, data: unknown): AxiosResponse {
  return { data, status, statusText: status < 300 ? 'OK' : 'Error', headers: {}, config };
}

/**
 * Uses the real AuthProvider (and its global 401/403 handler), unlike
 * tutor-mode-button.test.tsx, which mocks useAuth.
 */
describe('Tutor mode with an unverified account keeps the session (MEN-92)', () => {
  const originalAdapter = httpClient.defaults.adapter;
  let tutorRoleStatus: { status: number; body: unknown };

  const adapter: AxiosAdapter = async (config) => {
    if (config.url === '/users/me/tutor-role') {
      throw new AxiosError(
        `Request failed with status code ${tutorRoleStatus.status}`,
        AxiosError.ERR_BAD_REQUEST,
        config,
        undefined,
        response(config, tutorRoleStatus.status, tutorRoleStatus.body),
      );
    }
    return response(config, 200, PROFILE);
  };

  beforeEach(() => {
    httpClient.defaults.baseURL = 'http://localhost:8080/api/v1';
    httpClient.defaults.adapter = adapter;
    clearTokensInMemory();
    useAuthStore.setState({
      user: null,
      roles: [],
      status: 'initializing',
      errorMessage: null,
      sessionExpired: false,
    });
    resetKeycloakInitForTests();
    keycloakClient.updateToken = vi.fn().mockResolvedValue(false);
    keycloakClient.login = vi.fn().mockResolvedValue(undefined);
    keycloakClient.logout = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(keycloakClient, 'init').mockImplementation(async () => {
      keycloakClient.authenticated = true;
      keycloakClient.token = FAKE_JWT;
      keycloakClient.idToken = FAKE_JWT;
      keycloakClient.tokenParsed = {
        sub: 'user-1',
        email: PROFILE.email,
        name: PROFILE.fullName,
        email_verified: true,
      };
      return true;
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  afterAll(() => {
    httpClient.defaults.adapter = originalAdapter;
  });

  async function openProfileAndActivate() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/profile']}>
          <AuthProvider>
            <Routes>
              <Route
                path="/profile"
                element={
                  <>
                    <LocationProbe />
                    <ProfilePage />
                  </>
                }
              />
              <Route path="/unauthorized" element={<LocationProbe />} />
              <Route path="/login" element={<LocationProbe />} />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(useAuthStore.getState().status).toBe('authenticated'));
    await waitFor(() => expect(useAuthStore.getState().user?.emailVerified).toBe(true));
    fireEvent.click(await screen.findByRole('button', { name: 'Activar Modo Tutor' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar y activar' }));
  }

  it('stays on the profile, shows the verification message and keeps the session on ACCOUNT_NOT_VERIFIED', async () => {
    tutorRoleStatus = { status: 403, body: { code: 'ACCOUNT_NOT_VERIFIED', status: 403 } };
    await openProfileAndActivate();

    expect(await screen.findByText('Error al activar Modo Tutor')).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getAllByText(
          'Verifica tu correo institucional @uce.edu.ec para activar el Modo Tutor.',
        ).length,
      ).toBeGreaterThan(0),
    );
    expect(screen.getByTestId('location')).toHaveTextContent('/profile');
    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(useAuthStore.getState().user?.email).toBe(PROFILE.email);
  });

  it('still redirects to /unauthorized on any other 403', async () => {
    tutorRoleStatus = { status: 403, body: { code: 'FORBIDDEN', status: 403 } };
    await openProfileAndActivate();

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/unauthorized'),
    );
  });
});
