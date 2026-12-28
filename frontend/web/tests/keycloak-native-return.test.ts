// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  resolvePostLogoutUri,
  resolveReturnOrigin,
} from '@/features/identity/services/keycloakClient';

describe('Login and logout return URLs in the browser and the Tauri apps (MEN-258)', () => {
  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  });

  it('returns to the configured app URL in the browser', () => {
    expect(resolveReturnOrigin('https://app.mentor.test/')).toBe('https://app.mentor.test');
    expect(resolvePostLogoutUri('https://mentor.test')).toBe('https://mentor.test');
  });

  it('returns to the WebView origin inside the native apps', () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    expect(resolveReturnOrigin('https://app.mentor.test')).toBe(window.location.origin);
    expect(resolvePostLogoutUri('https://mentor.test')).toBe(`${window.location.origin}/login`);
  });
});
