import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { resolveRuntimeConfig } from '@/config';

const generator = resolve(process.cwd(), '../../scripts/write-runtime-config.mjs');
const publicEnv = {
  MENTOR_APP_URL: 'https://web.example.invalid',
  MENTOR_API_BASE_URL: 'https://gateway.example.invalid/api/v1',
  MENTOR_KEYCLOAK_URL: 'https://gateway.example.invalid',
  MENTOR_LANDING_URL: 'https://landing.example.invalid',
};

function generate(overrides: Record<string, string> = {}) {
  const root = mkdtempSync(join(tmpdir(), 'mentor-config-'));
  mkdirSync(join(root, 'web')); mkdirSync(join(root, 'landing'));
  const result = spawnSync(process.execPath, [generator, join(root, 'web'), join(root, 'landing')], {
    env: { PATH: process.env.PATH, ...publicEnv, ...overrides }, encoding: 'utf8',
  });
  return { root, result };
}

describe('Published deployment runtime configuration', () => {
  it('resolves QA login and realtime URLs without localhost fallbacks', () => {
    const { root, result } = generate();
    try {
      expect(result.status, result.stderr).toBe(0);
      const context = { window: {} };
      runInNewContext(readFileSync(join(root, 'web/config.js'), 'utf8'), context);
      const config = resolveRuntimeConfig(context.window, {});
      expect(config.appUrl).toBe('https://web.example.invalid');
      expect(config.apiBaseUrl).toBe('https://gateway.example.invalid/api/v1');
      expect(config.socketOrigin).toBe('https://gateway.example.invalid');
      expect(config.socketPath).toBe('/socket.io');
      expect(config.keycloakUrl).toBe('https://gateway.example.invalid');
      expect(JSON.stringify(config)).not.toContain('localhost:5173');
      const landing = { window: {} as { __MENTOR_CONFIG__?: { appUrl: string } } };
      runInNewContext(readFileSync(join(root, 'landing/config.js'), 'utf8'), landing);
      expect(landing.window.__MENTOR_CONFIG__?.appUrl).toBe('https://web.example.invalid');
    } finally { rmSync(root, { recursive: true, force: true }); }
  });

  it.each(['MENTOR_APP_URL', 'MENTOR_API_BASE_URL', 'MENTOR_KEYCLOAK_URL', 'MENTOR_LANDING_URL'])('rejects missing %s before publication', (key) => {
    const { root, result } = generate({ [key]: '' });
    try { expect(result.status).not.toBe(0); expect(result.stderr).toContain(key); }
    finally { rmSync(root, { recursive: true, force: true }); }
  });

  it.each(['http://localhost:5173', 'https://user:password@web.example.invalid', 'javascript:alert(1)', 'https://web.example.invalid/path'])('rejects invalid app origin %s', (value) => {
    const { root, result } = generate({ MENTOR_APP_URL: value });
    try { expect(result.status).not.toBe(0); expect(result.stderr).toContain('MENTOR_APP_URL'); }
    finally { rmSync(root, { recursive: true, force: true }); }
  });
});
