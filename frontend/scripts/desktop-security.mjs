const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
export const DESKTOP_ORIGIN = 'http://tauri.localhost';

export function endpoint(value, name, { allowLoopback = false } = {}) {
  try {
    if (typeof value !== 'string' || !value.trim() || /[\x00-\x1f\x7f]/.test(value)) throw new Error();
    const url = new URL(value.trim());
    if (url.username || url.password || url.search || url.hash || url.hostname.includes('*')) throw new Error();
    if (url.protocol !== 'https:' && !(allowLoopback && url.protocol === 'http:' && LOOPBACK.has(url.hostname))) throw new Error();
    return url;
  } catch {
    throw new Error(`${name} must be an absolute HTTPS URL without credentials, wildcards, query or fragment; explicit local acceptance permits HTTP loopback only`);
  }
}

export function createDesktopSecurity(env, options = {}) {
  const api = endpoint(env.VITE_API_BASE_URL, 'VITE_API_BASE_URL', options);
  const identity = endpoint(env.VITE_KEYCLOAK_URL, 'VITE_KEYCLOAK_URL', options);
  const socket = endpoint(env.VITE_SOCKET_ORIGIN, 'VITE_SOCKET_ORIGIN', options);
  const websocket = new URL(socket.origin);
  websocket.protocol = socket.protocol === 'https:' ? 'wss:' : 'ws:';
  return {
    csp: {
      'default-src': ["'self'"],
      'script-src': ["'self'"],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com'],
      'img-src': ["'self'", 'data:', 'blob:'],
      'connect-src': [...new Set(["'self'", 'ipc:', 'http://ipc.localhost', api.origin, identity.origin, socket.origin, websocket.origin])],
      'frame-src': ["'self'", identity.origin],
      'object-src': ["'none'"],
      'base-uri': ["'self'"],
      'form-action': ["'self'", identity.origin],
    },
  };
}
