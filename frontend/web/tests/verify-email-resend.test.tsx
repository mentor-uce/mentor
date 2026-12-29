// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VerifyEmailPendingPage } from '@/pages/auth/VerifyEmailPendingPage';
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import { httpClient } from '@/services/api';

const resendMock = vi.fn();
const originalAdapter = httpClient.defaults.adapter;

function reply(config: InternalAxiosRequestConfig, status: number, data: unknown = '') {
  return { data, status, statusText: String(status), headers: {}, config };
}

const adapter: AxiosAdapter = async (config) => {
  const response = await resendMock(config);
  if (response.status >= 400) {
    throw new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, undefined, response);
  }
  return response;
};


vi.mock('@/features/identity/context/AuthProvider', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/features/identity/context/AuthProvider')>();
  return {
    ...actual,
    useAuth: () => ({
      user: { email: 'ana@uce.edu.ec', emailVerified: false },
      isAuthenticated: true,
      logout: vi.fn(),
    }),
  };
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/verify-email?email=ana%40uce.edu.ec']}>
        <VerifyEmailPendingPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('VerifyEmailPendingPage resend (MEN-219)', () => {
  beforeEach(() => {
    resendMock.mockReset();
    httpClient.defaults.adapter = adapter;
  });
  afterEach(() => {
    cleanup();
    httpClient.defaults.adapter = originalAdapter;
  });

  it('sends the email, shows the success banner and locks the button (204, no body)', async () => {
    resendMock.mockImplementation(async (config) => reply(config, 204));
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /Reenviar correo de verificación/ }));
    await waitFor(() =>
      expect(screen.getByText(/Enviamos un nuevo enlace de verificación a ana@uce.edu.ec/)).toBeInTheDocument(),
    );
    const config = resendMock.mock.calls[0][0] as InternalAxiosRequestConfig;
    expect(config.url).toContain('/auth/resend-verification');
    expect(JSON.parse(String(config.data))).toEqual({ email: 'ana@uce.edu.ec' });
    expect(screen.getByRole('button', { name: /Reenviar disponible en/ })).toBeDisabled();
  });

  it('shows the rate-limit message and keeps the button locked on 429', async () => {
    resendMock.mockImplementation(async (config) =>
      reply(config, 429, { status: 429, message: 'Too many' }),
    );
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /Reenviar correo de verificación/ }));
    await waitFor(() =>
      expect(screen.getByText(/demasiados correos seguidos/)).toBeInTheDocument(),
    );
    expect(screen.getByRole('button', { name: /Reenviar disponible en/ })).toBeDisabled();
  });
});
