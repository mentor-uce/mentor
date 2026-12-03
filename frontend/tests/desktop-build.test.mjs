import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { prepareDesktopBuild } from '../scripts/build-desktop.mjs';

const releaseEnv = {
  VITE_API_BASE_URL: 'https://api.mentor.example/api/v1',
  VITE_KEYCLOAK_URL: 'https://id.mentor.example',
  VITE_KEYCLOAK_REALM: 'mentor', VITE_KEYCLOAK_CLIENT_ID: 'mentor-web',
  VITE_SOCKET_ORIGIN: 'https://api.mentor.example', VITE_SOCKET_PATH: '/socket.io',
};

test('desktop build generates an isolated config and native redirect origin without changing web config', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'mentor-desktop-build-'));
  try {
    await writeFile(join(directory, '.env.desktop.local'), 'VITE_API_BASE_URL=https://old.example/api/v1\n');
    const result = await prepareDesktopBuild({ directory, env: releaseEnv });
    const config = JSON.parse(await readFile(result.configPath, 'utf8'));
    assert.equal(result.env.VITE_API_BASE_URL, 'https://api.mentor.example/api/v1');
    assert.equal(result.env.VITE_APP_URL, 'http://tauri.localhost');
    assert.equal(result.env.VITE_LANDING_URL, 'http://tauri.localhost');
    assert.equal(result.env.VITE_API_GATEWAY_URL, releaseEnv.VITE_API_BASE_URL);
    assert.equal(config.build.frontendDist, '../web/dist-desktop');
    assert.equal(config.build.beforeBuildCommand, 'npm --prefix web run build -- --mode desktop');
    assert(config.app.security.csp['connect-src'].includes('wss://api.mentor.example'));
    assert.equal(await readFile(join(directory, '.env.desktop.local'), 'utf8'), 'VITE_API_BASE_URL=https://old.example/api/v1\n');
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('missing release settings and unsafe Socket.IO paths stop packaging before invoking Tauri', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'mentor-desktop-build-'));
  try {
    await assert.rejects(prepareDesktopBuild({ directory, env: {} }), /VITE_API_BASE_URL/);
    for (const path of ['https://evil.example', '//evil.example', '/socket.io?token=x']) {
      await assert.rejects(prepareDesktopBuild({ directory, env: { ...releaseEnv, VITE_SOCKET_PATH: path } }), /VITE_SOCKET_PATH/);
    }
    await assert.rejects(prepareDesktopBuild({ directory, env: { ...releaseEnv, VITE_KEYCLOAK_REALM: '' } }), /VITE_KEYCLOAK_REALM/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('canonical endpoints reach Vite unchanged by URL parser ambiguities', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'mentor-desktop-build-'));
  try {
    const result = await prepareDesktopBuild({ directory, env: { ...releaseEnv,
      VITE_API_BASE_URL: 'HTTPS://API.MENTOR.EXAMPLE:443/api/v1/',
      VITE_KEYCLOAK_URL: 'HTTPS://ID.MENTOR.EXAMPLE:443/',
      VITE_SOCKET_ORIGIN: 'HTTPS://SOCKET.MENTOR.EXAMPLE:443/',
    } });
    assert.equal(result.env.VITE_API_BASE_URL, 'https://api.mentor.example/api/v1');
    assert.equal(result.env.VITE_API_GATEWAY_URL, 'https://api.mentor.example/api/v1');
    assert.equal(result.env.VITE_KEYCLOAK_URL, 'https://id.mentor.example');
    assert.equal(result.env.VITE_SOCKET_ORIGIN, 'https://socket.mentor.example');
  } finally { await rm(directory, { recursive: true, force: true }); }
});
