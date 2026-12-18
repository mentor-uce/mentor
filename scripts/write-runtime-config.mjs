import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Only explicitly allowlisted public settings may enter the browser bundle.
function publicUrl(name, { originOnly = false, fallback } = {}) {
  const value = process.env[name]?.trim() || fallback;
  if (!value) throw new Error(`${name} is required`);
  let url;
  try { url = new URL(value); } catch { throw new Error(`${name} must be an absolute HTTPS URL`); }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      (originOnly && url.pathname !== '/')) {
    throw new Error(`${name} must be a public HTTPS ${originOnly ? 'origin' : 'URL'} without credentials, query or fragment`);
  }
  return url.href.replace(/\/+$/, '');
}

const appUrl = publicUrl('MENTOR_APP_URL', { originOnly: true });
const apiBaseUrl = publicUrl('MENTOR_API_BASE_URL');
if (!apiBaseUrl.endsWith('/api/v1')) throw new Error('MENTOR_API_BASE_URL must end with /api/v1');
const keycloakUrl = publicUrl('MENTOR_KEYCLOAK_URL');
const landingUrl = publicUrl('MENTOR_LANDING_URL', { originOnly: true });
const socketOrigin = publicUrl('MENTOR_SOCKET_ORIGIN', { originOnly: true, fallback: new URL(apiBaseUrl).origin });
const socketPath = process.env.MENTOR_SOCKET_PATH?.trim() || '/socket.io';
if (socketPath !== '/socket.io') throw new Error('MENTOR_SOCKET_PATH must match the backend /socket.io path');
const [webDirectory, landingDirectory] = process.argv.slice(2);
if (!webDirectory || !landingDirectory) throw new Error('Usage: node scripts/write-runtime-config.mjs <web-dist> <landing-dist>');
const serialize = (config) => `window.__MENTOR_CONFIG__ = Object.freeze(${JSON.stringify(config, null, 2)});\n`;
writeFileSync(join(webDirectory, 'config.js'), serialize({
  appUrl, apiBaseUrl, keycloakUrl, keycloakRealm: 'mentor', keycloakClientId: 'mentor-web',
  landingUrl, socketOrigin, socketPath,
}));
writeFileSync(join(landingDirectory, 'config.js'), serialize({ appUrl, webAppBaseUrl: appUrl }));
console.log('Generated validated public runtime configuration for web and landing.');
