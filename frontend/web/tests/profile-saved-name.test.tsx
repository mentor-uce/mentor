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

const PROFILE = {
  id: 'uce-1',
  email: 'ana@uce.edu.ec',
  fullName: 'Ana Torres',
  career: 'Computing',
  emailVerified: true,
  roles: ['STUDENT'],
  createdAt: '2026-01-01T00:00:00Z',
};

function reply(config: InternalAxiosRequestConfig, status: number, data: unknown): AxiosResponse {
  return { data, status, statusText: status < 300 ? 'OK' : 'Error', headers: {}, config };
}

describe('profile header name', () => {
  const originalAdapter = httpClient.defaults.adapter;
  let saveStatus = 400;

  const adapter: AxiosAdapter = async (config) => {
    if (config.method === 'put' && config.url === '/users/me') {
      if (saveStatus >= 400) {
        throw new AxiosError('Bad request', 'ERR_BAD_REQUEST', config, undefined, reply(config, saveStatus, {}));
      }
      return reply(config, 200, { ...PROFILE, ...JSON.parse(String(config.data)) });
    }
    return reply(config, 200, PROFILE);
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

  beforeEach(() => {
    httpClient.defaults.baseURL = 'http://localhost:8080/api/v1';
    httpClient.defaults.adapter = adapter;
    keycloakClient.authenticated = true;
    keycloakClient.updateToken = vi.fn().mockResolvedValue(true);
    vi.spyOn(socketIoRealtimeAdapter, 'refreshAuth').mockResolvedValue(undefined);
    useAuthStore.getState().setSession({
      id: PROFILE.id,
      email: PROFILE.email,
      fullName: PROFILE.fullName,
      career: PROFILE.career,
      emailVerified: true,
      roles: ['STUDENT'],
      activeRole: 'STUDENT',
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useAuthStore.getState().clearSession();
  });

  afterAll(() => {
    httpClient.defaults.adapter = originalAdapter;
  });

  it('keeps the saved name everywhere while the user types a new one', async () => {
    renderProfile();
    const input = await screen.findByLabelText(/Nombre completo/i);

    fireEvent.change(input, { target: { value: 'Otro Nombre' } });

    expect(screen.queryByText('Otro Nombre')).not.toBeInTheDocument();
    expect(screen.getAllByText('Ana Torres').length).toBeGreaterThan(0);
  });

  it('keeps the saved name when the save fails', async () => {
    saveStatus = 400;
    renderProfile();
    const input = await screen.findByLabelText(/Nombre completo/i);
    fireEvent.change(input, { target: { value: 'Otro Nombre' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(screen.queryByText('Otro Nombre')).not.toBeInTheDocument();
    expect(screen.getAllByText('Ana Torres').length).toBeGreaterThan(0);
  });

  it('shows the new name after a successful save', async () => {
    saveStatus = 200;
    renderProfile();
    const input = await screen.findByLabelText(/Nombre completo/i);
    fireEvent.change(input, { target: { value: 'Otro Nombre' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(screen.getAllByText('Otro Nombre').length).toBeGreaterThan(0));
  });
});
