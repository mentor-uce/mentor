import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { resolveRuntimeConfig } from '@/config';

const testsDir = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(testsDir, '..');
const repoRoot = path.resolve(webRoot, '../..');

describe('Docker, Nginx & Runtime Config Validation (MEN-32)', () => {
  describe('External /config.js and window.__MENTOR_CONFIG__ resolution', () => {
    it('resolves all web runtime keys from window.__MENTOR_CONFIG__ without secrets', () => {
      const resolved = resolveRuntimeConfig(
        {
          __MENTOR_CONFIG__: {
            apiBaseUrl: 'https://gateway.mentor.test/api/v1/',
            keycloakUrl: 'https://sso.mentor.test/',
            keycloakRealm: 'mentor-qa',
            keycloakClientId: 'mentor-web-qa',
            socketOrigin: 'https://ws.mentor.test/',
            socketPath: '/rt/socket.io/',
            landingUrl: 'https://landing.mentor.test/',
          },
        },
        {},
      );

      expect(resolved.apiBaseUrl).toBe('https://gateway.mentor.test/api/v1');
      expect(resolved.keycloakUrl).toBe('https://sso.mentor.test');
      expect(resolved.keycloakRealm).toBe('mentor-qa');
      expect(resolved.keycloakClientId).toBe('mentor-web-qa');
      expect(resolved.socketOrigin).toBe('https://ws.mentor.test');
      expect(resolved.socketPath).toBe('/rt/socket.io');
      expect(resolved.landingUrl).toBe('https://landing.mentor.test');
    });

    it('loads /config.js in both web index.html and landing PublicLayout.astro', () => {
      const webIndexHtml = readFileSync(
        path.join(webRoot, 'index.html'),
        'utf8',
      );
      const landingLayout = readFileSync(
        path.join(repoRoot, 'frontend/landing/src/layouts/PublicLayout.astro'),
        'utf8',
      );

      expect(webIndexHtml).toContain('<script src="/config.js"></script>');
      expect(landingLayout).toContain('<script is:inline src="/config.js"></script>');
    });

    it('generates /config.js in entrypoint scripts without exposing secrets or DB passwords', () => {
      const webEntrypoint = readFileSync(
        path.join(webRoot, 'docker-entrypoint.d/40-generate-config.sh'),
        'utf8',
      );
      const landingEntrypoint = readFileSync(
        path.join(
          repoRoot,
          'frontend/landing/docker-entrypoint.d/40-generate-config.sh',
        ),
        'utf8',
      );

      for (const script of [webEntrypoint, landingEntrypoint]) {
        const executableLines = script.replace(/#.*$/gm, '');
        expect(executableLines).toContain('window.__MENTOR_CONFIG__');
        expect(executableLines).not.toMatch(
          /POSTGRES_PASSWORD|MONGO_PASSWORD|REDIS_PASSWORD|KEYCLOAK_ADMIN_PASSWORD|client_secret/i,
        );
      }

      expect(webEntrypoint).toContain('apiBaseUrl');
      expect(webEntrypoint).toContain('keycloakUrl');
      expect(webEntrypoint).toContain('keycloakRealm');
      expect(webEntrypoint).toContain('keycloakClientId');
      expect(webEntrypoint).toContain('socketOrigin');
      expect(webEntrypoint).toContain('socketPath');
      expect(webEntrypoint).toContain('landingUrl');

      expect(landingEntrypoint).toContain('appUrl');
      expect(landingEntrypoint).toContain('webAppBaseUrl');
    });
  });

  describe('Nginx configuration (frontend/web and frontend/landing)', () => {
    const webNginx = readFileSync(path.join(webRoot, 'nginx.conf'), 'utf8');
    const landingNginx = readFileSync(
      path.join(repoRoot, 'frontend/landing/nginx.conf'),
      'utf8',
    );

    it('exposes /healthz returning 200 ok in both Nginx configs', () => {
      for (const conf of [webNginx, landingNginx]) {
        expect(conf).toContain('location = /healthz');
        expect(conf).toContain('return 200 "ok\\n"');
        expect(conf).toContain('Cache-Control "no-store"');
      }
    });

    it('enforces SPA history fallback in frontend/web/nginx.conf', () => {
      expect(webNginx).toContain('try_files $uri $uri/ /index.html;');
    });

    it('configures required HTTP security headers in both Nginx configs', () => {
      for (const conf of [webNginx, landingNginx]) {
        expect(conf).toContain('X-Frame-Options');
        expect(conf).toContain('X-Content-Type-Options "nosniff"');
        expect(conf).toContain('Referrer-Policy');
        expect(conf).toContain('Permissions-Policy');
        expect(conf).toContain('Content-Security-Policy');
      }
    });

    it('separates immutable asset caching from no-cache HTML and /config.js directives', () => {
      expect(webNginx).toContain('location ^~ /assets/');
      expect(webNginx).toContain(
        'Cache-Control "public, max-age=31536000, immutable"',
      );
      expect(webNginx).toContain(
        'Cache-Control "no-cache, no-store, must-revalidate"',
      );

      expect(landingNginx).toContain('location = /config.js');
      expect(landingNginx).toContain('location ^~ /_astro/');
      expect(landingNginx).toContain(
        'Cache-Control "public, max-age=31536000, immutable"',
      );
      expect(landingNginx).toContain(
        'Cache-Control "no-cache, no-store, must-revalidate"',
      );
    });
  });

  describe('Docker Compose integration', () => {
    it('wires frontend and landing services with /healthz healthchecks and local ports', () => {
      const rootCompose = readFileSync(
        path.join(repoRoot, 'docker-compose.yml'),
        'utf8',
      );
      const backendCompose = readFileSync(
        path.join(repoRoot, 'backend/docker-compose.yml'),
        'utf8',
      );

      expect(rootCompose).toContain('./backend/docker-compose.yml');
      expect(backendCompose).toContain('dockerfile: frontend/web/Dockerfile');
      expect(backendCompose).toContain('"5173:80"');
      expect(backendCompose).toContain('context: ../frontend/landing');
      expect(backendCompose).toContain('"4321:80"');
      expect(backendCompose).toContain('http://127.0.0.1/healthz');
    });
  });
});
