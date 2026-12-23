// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VerifyEmailPendingPage } from '@/pages/auth/VerifyEmailPendingPage';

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

function renderAt(url: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <VerifyEmailPendingPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('VerifyEmailPendingPage redirect reason (MEN-220)', () => {
  afterEach(cleanup);

  it('explains why the user was redirected when RequireVerified sends them here', () => {
    renderAt('/verify-email?email=ana%40uce.edu.ec&reason=unverified');
    expect(screen.getByText('Verificación requerida')).toBeInTheDocument();
  });

  it('does not show the notice on a direct visit', () => {
    renderAt('/verify-email?email=ana%40uce.edu.ec');
    expect(screen.queryByText('Verificación requerida')).not.toBeInTheDocument();
  });
});
