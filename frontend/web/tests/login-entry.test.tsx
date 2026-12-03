// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React, { StrictMode } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/features/identity';
import { keycloakClient, resetKeycloakInitForTests } from '@/features/identity/services/keycloakClient';
import { useAuthStore } from '@/features/identity/store/useAuthStore';
import { LoginPage } from '@/pages/auth/LoginPage';

beforeEach(() => {
  resetKeycloakInitForTests();
  useAuthStore.getState().clearSession();
  vi.spyOn(keycloakClient, 'init').mockResolvedValue(false);
  vi.spyOn(keycloakClient, 'login').mockResolvedValue(undefined);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); resetKeycloakInitForTests(); });

it('starts one PKCE login from the landing entry without collecting credentials twice', async () => {
  render(<StrictMode><MemoryRouter initialEntries={['/login?redirect=%2Fdashboard']}><AuthProvider><LoginPage /></AuthProvider></MemoryRouter></StrictMode>);
  await waitFor(() => expect(keycloakClient.login).toHaveBeenCalledTimes(1));
  expect(keycloakClient.login).toHaveBeenCalledWith({ redirectUri: 'http://localhost:5173/dashboard' });
  expect(document.querySelector('input[type="password"]')).toBeNull();
  expect(document.querySelector('input[type="email"]')).toBeNull();
});

it('shows a recoverable error instead of redirecting repeatedly after an OIDC failure', async () => {
  render(<MemoryRouter initialEntries={['/login?error=access_denied']}><AuthProvider><LoginPage /></AuthProvider></MemoryRouter>);
  await screen.findByText('Acceso denegado');
  expect(keycloakClient.login).not.toHaveBeenCalled();
  expect(document.querySelector('input[type="password"]')).toBeNull();
});
