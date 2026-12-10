// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  KEYCLOAK_INIT_OPTIONS,
  NATIVE_KEYCLOAK_INIT_OPTIONS,
  initKeycloak,
  isNativeShell,
  keycloakClient,
  resetKeycloakInitForTests,
} from '@/features/identity/services/keycloakClient';

describe('Keycloak init in browsers and the Tauri apps (APK stuck on "Conectando…")', () => {
  afterEach(() => {
    resetKeycloakInitForTests();
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
    window.history.replaceState({}, '', '/');
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('detects the Tauri WebView by its native origin or injected internals', () => {
    expect(isNativeShell(window)).toBe(false);
    expect(isNativeShell({ location: { hostname: 'tauri.localhost' } } as unknown as Window)).toBe(true);
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    expect(isNativeShell(window)).toBe(true);
  });

  it('skips the silent check-sso iframe in the native apps but keeps PKCE S256', async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    const init = vi.spyOn(keycloakClient, 'init').mockResolvedValue(false);
    await expect(initKeycloak()).resolves.toBe(false);
    const options = init.mock.calls[0][0];
    expect(options.pkceMethod).toBe('S256');
    expect(options.onLoad).toBeUndefined();
    expect(options.silentCheckSsoRedirectUri).toBeUndefined();
    expect(NATIVE_KEYCLOAK_INIT_OPTIONS.checkLoginIframe).toBe(false);
  });

  it('keeps silent check-sso in the browser', async () => {
    const init = vi.spyOn(keycloakClient, 'init').mockResolvedValue(true);
    await expect(initKeycloak()).resolves.toBe(true);
    expect(init.mock.calls[0][0].onLoad).toBe(KEYCLOAK_INIT_OPTIONS.onLoad);
  });

  it('continues unauthenticated when the silent check never answers', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(keycloakClient, 'init').mockReturnValue(new Promise<boolean>(() => undefined));
    const result = initKeycloak(8000);
    await vi.advanceTimersByTimeAsync(8000);
    await expect(result).resolves.toBe(false);
  });

  it('never cuts short the code exchange of a returning sign-in', async () => {
    vi.useFakeTimers();
    window.history.replaceState({}, '', '/dashboard?code=abc&state=xyz');
    let finish: (value: boolean) => void = () => undefined;
    vi.spyOn(keycloakClient, 'init').mockReturnValue(new Promise<boolean>((resolve) => { finish = resolve; }));
    const result = initKeycloak(8000);
    await vi.advanceTimersByTimeAsync(20000);
    finish(true);
    await expect(result).resolves.toBe(true);
  });
});
