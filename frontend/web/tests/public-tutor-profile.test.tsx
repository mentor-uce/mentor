// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicTutorProfilePage } from '@/pages/profile/PublicTutorProfilePage';
import { httpClient } from '@/services/api';

const handler = vi.fn();
const originalAdapter = httpClient.defaults.adapter;

function reply(config: InternalAxiosRequestConfig, status: number, data: unknown = '') {
  return { data, status, statusText: String(status), headers: {}, config };
}

const adapter: AxiosAdapter = async (config) => {
  const response = await handler(config);
  if (response.status >= 400) {
    throw new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, undefined, response);
  }
  return response;
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/tutors/u-1']}>
        <Routes>
          <Route path="/tutors/:id" element={<PublicTutorProfilePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('PublicTutorProfilePage (MEN-263)', () => {
  beforeEach(() => {
    handler.mockReset();
    httpClient.defaults.adapter = adapter;
  });
  afterEach(() => {
    cleanup();
    httpClient.defaults.adapter = originalAdapter;
  });

  it('shows name, career and tutor badge from the public profile', async () => {
    handler.mockImplementation(async (config) =>
      reply(config, 200, { id: 'u-1', fullName: 'Ana Torres', career: 'Sistemas', isTutor: true }),
    );
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Ana Torres' })).toBeInTheDocument();
    expect(screen.getByText('Sistemas')).toBeInTheDocument();
    expect(screen.getByText('Tutor')).toBeInTheDocument();
    expect(handler.mock.calls[0][0].url).toContain('/users/u-1/public-profile');
  });

  it('shows a not-found message on 404', async () => {
    handler.mockImplementation(async (config) => reply(config, 404, { status: 404 }));
    renderPage();
    expect(await screen.findByText('No encontramos este perfil')).toBeInTheDocument();
  });

  it('shows a retry option on server errors', async () => {
    handler.mockImplementation(async (config) => reply(config, 500, { status: 500 }));
    renderPage();
    expect(
      await screen.findByText('No se pudo cargar el perfil', {}, { timeout: 4000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });
});
