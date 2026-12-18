import assert from 'node:assert/strict';
import test from 'node:test';
import { createDesktopSecurity } from '../scripts/desktop-security.mjs';

const endpoints = {
  VITE_API_BASE_URL: 'https://api.mentor.example/api/v1',
  VITE_KEYCLOAK_URL: 'https://identity.mentor.example',
  VITE_SOCKET_ORIGIN: 'https://socket.mentor.example',
};

test('release CSP admits exact API, identity and websocket origins without broad network access', () => {
  const { csp } = createDesktopSecurity(endpoints);
  assert.deepEqual(csp['connect-src'], ["'self'", 'ipc:', 'http://ipc.localhost', 'https://api.mentor.example', 'https://identity.mentor.example', 'https://socket.mentor.example', 'wss://socket.mentor.example']);
  assert.deepEqual(csp['frame-src'], ["'self'", 'https://identity.mentor.example']);
  assert.deepEqual(csp['object-src'], ["'none'"]);
  assert.deepEqual(csp['script-src'], ["'self'"]);
  assert(!Object.values(csp).flat().some((source) => ['*', 'https:', 'http:', "'unsafe-eval'"].includes(source)));
});

test('release config rejects missing, relative, credential-bearing and insecure endpoints', () => {
  for (const invalid of ['', '/api/v1', 'https://user:password@api.example', 'http://api.example', 'https://*.example', 'https://api.example/#token', 'https://api.example/?token=x', 'https:api.example', 'https://api.example/?', 'https://api.example/#']) {
    assert.throws(() => createDesktopSecurity({ ...endpoints, VITE_API_BASE_URL: invalid }), /VITE_API_BASE_URL/);
  }
});

test('explicit local acceptance permits HTTP loopback but never a remote insecure endpoint', () => {
  const local = { VITE_API_BASE_URL: 'http://localhost:8080/api/v1', VITE_KEYCLOAK_URL: 'http://127.0.0.1:8081', VITE_SOCKET_ORIGIN: 'http://localhost:8080' };
  const { csp } = createDesktopSecurity(local, { allowLoopback: true });
  assert(csp['connect-src'].includes('ws://localhost:8080'));
  assert.throws(() => createDesktopSecurity({ ...local, VITE_SOCKET_ORIGIN: 'http://192.168.1.10:8080' }, { allowLoopback: true }), /VITE_SOCKET_ORIGIN/);
  assert.throws(() => createDesktopSecurity(local), /VITE_API_BASE_URL/);
});

test('Socket.IO configuration rejects a URL path that would change the namespace endpoint', () => {
  assert.throws(() => createDesktopSecurity({ ...endpoints, VITE_SOCKET_ORIGIN: 'https://socket.mentor.example/api' }), /VITE_SOCKET_ORIGIN/);
});
