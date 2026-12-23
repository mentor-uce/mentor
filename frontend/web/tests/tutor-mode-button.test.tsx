// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  AxiosError,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { socketIoRealtimeAdapter } from '@/adapters';
import { keycloakClient } from '@/features/identity/services/keycloakClient';
import { useAuthStore } from '@/features/identity/store/useAuthStore';
import { ProfilePage } from '@/pages/profile/ProfilePage';
import { httpClient } from '@/services/api';

// ProfilePage reads the session through useAuth(); here it is backed by the in-memory store.
vi.mock('@/features/identity/context/AuthProvider', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/features/identity/context/AuthProvider')>();
  const { useAuthStore: store } = await import('@/features/identity/store/useAuthStore');
  return {
    ...actual,
    useAuth: () => {
      const user = store((state) => state.user);
      return { user, isAuthenticated: true, logout: vi.fn() };
    },
  };
});

const STUDENT = {
  id: 'uce-1',
  email: 'ana@uce.edu.ec',
  fullName: 'Ana Torres',
  career: 'Computing',
  createdAt: '2026-01-01T00:00:00Z',
};

function json(config: InternalAxiosRequestConfig, status: number, data: unknown): AxiosResponse {
  return { data, status, statusText: status < 300 ? 'OK' : 'Error', headers: {}, config };
}

function tutorRoleBody(tokenRefreshRequired: boolean) {
  return {
    user: { ...STUDENT, emailVerified: true, roles: ['STUDENT', 'TUTOR'] },
    tokenRefreshRequired,
    message: 'Tutor role activated',
  };
}

describe('"Activate tutor mode" button on the profile (MEN-92 / MEN-93)', () => {
  const originalAdapter = httpClient.defaults.adapter;
  const requests: InternalAxiosRequestConfig[] = [];
  let profile: { emailVerified: boolean; roles: string[] };
  let tutorRoleReply: (config: InternalAxiosRequestConfig) => Promise<AxiosResponse>;

  const adapter: AxiosAdapter = async (config) => {
    requests.push(config);
    if (config.url === '/users/me/tutor-role') {
      const reply = await tutorRoleReply(config);
      // The backend now persists the new role, so the profile reload returns it.
      if (reply.status < 300) profile = { emailVerified: true, roles: ['STUDENT', 'TUTOR'] };
      return reply;
    }
    return json(config, 200, { ...STUDENT, ...profile });
  };

  function renderProfile() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <ProfilePage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  function signIn(emailVerified: boolean, roles: ('STUDENT' | 'TUTOR')[]) {
    profile = { emailVerified, roles };
    useAuthStore.getState().setSession({
      id: STUDENT.id,
      email: STUDENT.email,
      fullName: STUDENT.fullName,
      career: STUDENT.career,
      emailVerified,
      roles,
      activeRole: 'STUDENT',
    });
  }

  beforeEach(() => {
    requests.length = 0;
    httpClient.defaults.baseURL = 'http://localhost:8080/api/v1';
    httpClient.defaults.adapter = adapter;
    keycloakClient.authenticated = true;
    keycloakClient.updateToken = vi.fn().mockResolvedValue(true);
    vi.spyOn(socketIoRealtimeAdapter, 'refreshAuth').mockResolvedValue(undefined);
    tutorRoleReply = async (config) =>
      json(config, 200, tutorRoleBody(true));
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useAuthStore.getState().clearSession();
  });

  afterAll(() => {
    httpClient.defaults.adapter = originalAdapter;
  });

  const tutorCalls = () => requests.filter((r) => r.url === '/users/me/tutor-role');

  it('shows the email verification notice and a disabled button for an unverified account', async () => {
    signIn(false, ['STUDENT']);
    renderProfile();

    expect(
      await screen.findByText(
        'Verifica tu correo institucional @uce.edu.ec para activar el Modo Tutor.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Activar Modo Tutor' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Ir a verificar mi correo' })).toBeInTheDocument();
    expect(tutorCalls()).toHaveLength(0);
  });

  it('does not show the button to a user who is already a tutor', async () => {
    signIn(true, ['STUDENT', 'TUTOR']);
    renderProfile();

    expect(await screen.findByText('Rol de Tutor habilitado')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Activar Modo Tutor' })).not.toBeInTheDocument();
  });

  it('asks for confirmation and sends nothing when the user cancels', async () => {
    signIn(true, ['STUDENT']);
    renderProfile();

    fireEvent.click(await screen.findByRole('button', { name: 'Activar Modo Tutor' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(tutorCalls()).toHaveLength(0);
  });

  it('activates tutor mode, refreshes the token and updates the roles without signing in again', async () => {
    signIn(true, ['STUDENT']);
    renderProfile();

    fireEvent.click(await screen.findByRole('button', { name: 'Activar Modo Tutor' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar y activar' }));

    expect(await screen.findByText('¡Modo Tutor activado!')).toBeInTheDocument();
    expect(tutorCalls()).toHaveLength(1);
    expect(tutorCalls()[0].method).toBe('post');
    expect(keycloakClient.updateToken).toHaveBeenCalledWith(-1);
    expect(useAuthStore.getState().roles).toEqual(['STUDENT', 'TUTOR']);
    expect(await screen.findByText('Rol de Tutor habilitado')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Activar Modo Tutor' })).not.toBeInTheDocument();
  });

  it('does not refresh the token when the backend does not ask for it', async () => {
    tutorRoleReply = async (config) =>
      json(config, 200, tutorRoleBody(false));
    signIn(true, ['STUDENT']);
    renderProfile();

    fireEvent.click(await screen.findByRole('button', { name: 'Activar Modo Tutor' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar y activar' }));

    expect(await screen.findByText('¡Modo Tutor activado!')).toBeInTheDocument();
    expect(keycloakClient.updateToken).not.toHaveBeenCalledWith(-1);
    expect(useAuthStore.getState().roles).toEqual(['STUDENT', 'TUTOR']);
  });

  it('explains that the email must be verified when the backend answers ACCOUNT_NOT_VERIFIED', async () => {
    tutorRoleReply = async (config) => {
      throw new AxiosError(
        'Request failed with status code 403',
        AxiosError.ERR_BAD_REQUEST,
        config,
        undefined,
        json(config, 403, { code: 'ACCOUNT_NOT_VERIFIED', status: 403 }),
      );
    };
    signIn(true, ['STUDENT']);
    renderProfile();

    fireEvent.click(await screen.findByRole('button', { name: 'Activar Modo Tutor' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar y activar' }));

    expect(await screen.findByText('Error al activar Modo Tutor')).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getAllByText(
          'Verifica tu correo institucional @uce.edu.ec para activar el Modo Tutor.',
        ).length,
      ).toBeGreaterThan(0),
    );
    expect(useAuthStore.getState().roles).toEqual(['STUDENT']);
    expect(keycloakClient.updateToken).not.toHaveBeenCalledWith(-1);
  });
  const failWith = (status: number, body: unknown) => {
    tutorRoleReply = async (config) => {
      throw new AxiosError(
        `Request failed with status code ${status}`,
        status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
        config,
        undefined,
        json(config, status, body),
      );
    };
  };

  async function activateAndExpect(message: string) {
    signIn(true, ['STUDENT']);
    renderProfile();
    fireEvent.click(await screen.findByRole('button', { name: 'Activar Modo Tutor' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar y activar' }));
    expect(await screen.findByText('Error al activar Modo Tutor')).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByText(message).length).toBeGreaterThan(0));
    expect(useAuthStore.getState().roles).toEqual(['STUDENT']);
  }

  it('shows a friendly message when the identity service is unavailable (503)', async () => {
    failWith(503, { code: 'KEYCLOAK_UNAVAILABLE', status: 503 });
    await activateAndExpect(
      'El servicio de identidad no está disponible por ahora. Inténtalo de nuevo en unos minutos.',
    );
  });

  it('shows a friendly message when the role assignment is rejected', async () => {
    failWith(409, { code: 'TUTOR_ROLE_ACTIVATION_FAILED', status: 409 });
    await activateAndExpect(
      'No pudimos asignar el rol de Tutor a tu cuenta. Inténtalo de nuevo o contacta a soporte.',
    );
  });

  it('shows a friendly message when the server cannot be reached', async () => {
    tutorRoleReply = async (config) => {
      throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
    };
    await activateAndExpect(
      'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
    );
  });
});
