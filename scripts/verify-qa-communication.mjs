import assert from 'node:assert/strict';
import { randomBytes, createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

const mode = process.argv[2];
assert(['backend', 'frontend'].includes(mode), 'Expected backend or frontend verification mode');
const appUrl = new URL(process.env.MENTOR_APP_URL).origin;
const apiUrl = new URL(process.env.MENTOR_API_BASE_URL);
const gateway = apiUrl.origin;

async function request(url, options = {}) {
  return fetch(url, { ...options, signal: AbortSignal.timeout(15000) });
}

async function checkBackend() {
  const health = await request(`${gateway}/actuator/health`);
  assert.equal(health.status, 200, 'Backend health is unavailable');
  assert.equal((await health.json()).status, 'UP', 'Backend is not ready');
  const hello = await request(`${apiUrl}/hello`, { headers: { Origin: appUrl } });
  assert.equal(hello.status, 200, 'Public API routing is unavailable');
  assert.equal(hello.headers.get('access-control-allow-origin'), appUrl, 'Public API CORS origin mismatch');
  assert.equal((await hello.json()).message, 'Mentor backend is running');
  const preflight = await request(`${apiUrl}/users/me`, {
    method: 'OPTIONS', headers: { Origin: appUrl, 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'authorization,content-type' },
  });
  assert.equal(preflight.status, 200, 'Authenticated API preflight failed');
  assert.equal(preflight.headers.get('access-control-allow-origin'), appUrl, 'Preflight origin mismatch');
  for (const path of ['/users/me', '/auth/me']) {
    const anonymous = await request(`${apiUrl}${path}`, { headers: { Origin: appUrl } });
    assert.equal(anonymous.status, 401, 'Anonymous profile access must be rejected');
    assert.equal(anonymous.headers.get('access-control-allow-origin'), appUrl, 'Browsers cannot read authentication failures');
  }
  const schema = await request(`${gateway}/v3/api-docs`);
  assert.equal(schema.status, 200);
  assert((await schema.json()).paths['/api/v1/users/me']?.get, 'Deployed backend is missing the frontend profile contract');
  await new Promise((resolve, reject) => {
    const url = new URL('/socket.io/?EIO=4&transport=websocket', gateway);
    url.protocol = 'wss:';
    const socket = new WebSocket(url);
    let namespaceRejected = false;
    const timeout = setTimeout(() => finish(new Error('Public Socket.IO handshake timed out')), 15000);
    function finish(error) {
      clearTimeout(timeout); socket.close();
      if (error) reject(error); else resolve();
    }
    socket.addEventListener('message', ({ data }) => {
      const frame = String(data);
      if (frame.startsWith('0{')) {
        try { assert(JSON.parse(frame.slice(1)).sid, 'Missing Engine.IO session'); }
        catch (error) { finish(error); return; }
        socket.send('40/mentor,{}');
      } else if (frame.startsWith('44/mentor,')) {
        namespaceRejected = true;
        finish();
      } else if (frame.startsWith('40/mentor,')) {
        finish(new Error('Socket.IO accepted an unauthenticated namespace connection'));
      } else if (frame === '2') socket.send('3');
    });
    socket.addEventListener('error', () => finish(new Error('Public WebSocket upgrade failed')));
    socket.addEventListener('close', () => { if (!namespaceRejected) finish(new Error('Socket.IO closed before validating authentication')); });
  });
}

async function checkFrontend() {
  const response = await request(`${appUrl}/config.js`);
  assert.equal(response.status, 200);
  const source = await response.text();
  const match = source.match(/^window\.__MENTOR_CONFIG__ = Object\.freeze\(([\s\S]+)\);\s*$/);
  assert(match, 'Published config.js is not the validated deployment configuration');
  const config = JSON.parse(match[1]);
  assert.equal(config.appUrl, appUrl);
  assert.equal(config.apiBaseUrl, apiUrl.href.replace(/\/$/, ''));
  assert.equal(config.socketOrigin, process.env.MENTOR_SOCKET_ORIGIN || gateway);
  assert.equal(config.socketPath, process.env.MENTOR_SOCKET_PATH || '/socket.io');
  assert.equal(config.keycloakUrl, process.env.MENTOR_KEYCLOAK_URL.replace(/\/+$/, ''));
  assert.equal(config.landingUrl, process.env.MENTOR_LANDING_URL.replace(/\/+$/, ''));
  const discovery = await request(`${config.keycloakUrl}/realms/mentor/.well-known/openid-configuration`);
  assert.equal(discovery.status, 200);
  const oidc = await discovery.json();
  assert.equal(oidc.issuer, `${config.keycloakUrl}/realms/mentor`);
  const login = new URL(oidc.authorization_endpoint);
  const verifier = randomBytes(32).toString('base64url');
  login.search = new URLSearchParams({ client_id: 'mentor-web', redirect_uri: `${appUrl}/dashboard`, response_type: 'code', scope: 'openid', code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256' });
  const page = await request(login);
  assert.equal(page.status, 200, 'Keycloak rejected the QA redirect URI');
  assert((await page.text()).includes('kc-form-login'), 'Keycloak did not present its login form');
}

let lastError;
for (let attempt = 0; attempt < 32; attempt++) {
  try {
    await (mode === 'backend' ? checkBackend() : checkFrontend());
    console.log(`Public ${mode} communication verification passed.`);
    process.exit(0);
  } catch (error) {
    lastError = error;
    console.log(`Waiting for ${mode} deployment propagation (${attempt + 1}/32): ${error.message}`);
    if (attempt < 31) await delay(15000);
  }
}
throw lastError;
