import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { prepareAndroidBuild } from '../scripts/build-android.mjs';

const qaEnv = {
  VITE_API_BASE_URL: 'https://api.mentor.example/api/v1',
  VITE_KEYCLOAK_URL: 'https://id.mentor.example',
  VITE_KEYCLOAK_REALM: 'mentor', VITE_KEYCLOAK_CLIENT_ID: 'mentor-web',
  VITE_SOCKET_ORIGIN: 'https://api.mentor.example', VITE_SOCKET_PATH: '/socket.io',
};

test('android build bundles real endpoints and the native tauri.localhost return origin', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'mentor-android-build-'));
  try {
    const result = await prepareAndroidBuild({ directory, env: qaEnv });
    const config = JSON.parse(await readFile(result.configPath, 'utf8'));
    assert.equal(result.env.VITE_KEYCLOAK_URL, 'https://id.mentor.example');
    assert.equal(result.env.VITE_APP_URL, 'http://tauri.localhost');
    assert.equal(result.env.VITE_LANDING_URL, 'http://tauri.localhost');
    assert.equal(config.build.frontendDist, '../web/dist-android');
    assert.equal(config.build.beforeBuildCommand, 'npm --prefix web run build -- --mode android');
    assert(config.app.security.csp['connect-src'].includes('https://id.mentor.example'));
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('android build reads .env.android.local and refuses the localhost defaults', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'mentor-android-build-'));
  try {
    await assert.rejects(prepareAndroidBuild({ directory, env: {} }), /VITE_API_BASE_URL/);
    const local = { ...qaEnv, VITE_KEYCLOAK_URL: 'http://localhost:8081' };
    await assert.rejects(prepareAndroidBuild({ directory, env: local }), /VITE_KEYCLOAK_URL/);
    const allowed = await prepareAndroidBuild({ directory, env: { ...local, MENTOR_ANDROID_LOCAL_ACCEPTANCE: '1' } });
    assert.equal(allowed.env.VITE_KEYCLOAK_URL, 'http://localhost:8081');
    await writeFile(join(directory, '.env.android.local'), Object.entries(qaEnv).map(([k, v]) => `${k}=${v}`).join('\n'));
    const fromFile = await prepareAndroidBuild({ directory, env: {} });
    assert.equal(fromFile.env.VITE_API_BASE_URL, qaEnv.VITE_API_BASE_URL);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
