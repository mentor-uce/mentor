# MEN-32: Frontend Containerization Guide (Astro Landing & React SPA)

This document details the multi-stage Docker architecture, Nginx serving rules, runtime `/config.js` injection (`window.__MENTOR_CONFIG__`), and local validation procedures for `frontend/landing` and `frontend/web`.

> **Scope notice:** This containerization setup targets local development and integration validation via Docker Compose (`app` profile). It does not configure production high-availability orchestration (no Kubernetes, Docker Swarm, or multi-region replication).

## 1. Multi-Stage Docker Architecture

Both frontend applications use a two-stage build (`node:20-alpine` → `nginx:1.27-alpine`):

| Application | Dockerfile | Build Context | Host Port | Health Check |
| --- | --- | --- | --- | --- |
| Astro Landing (`frontend/landing`) | `frontend/landing/Dockerfile` | `./frontend/landing` | `4321:80` | `GET /healthz` (`200 ok`) |
| React Web SPA (`frontend/web`) | `frontend/web/Dockerfile` | `.` (monorepo root for `@design-system`) | `5173:80` | `GET /healthz` (`200 ok`) |

### Nginx Security & Caching Rules
- **Health endpoint**: `GET /healthz` returns `200 ok` (`text/plain`) with `Cache-Control: no-store`.
- **SPA History Fallback (`frontend/web/nginx.conf`)**: `try_files $uri $uri/ /index.html;` ensures direct navigation to `/login`, `/register`, `/verify-email`, `/profile`, `/dashboard`, `/tutor`, and `/admin` returns `200 OK`.
- **Cache Policy**:
  - Hashed assets (`/assets/*` in `frontend/web`, `/_astro/*` and static asset extensions in `frontend/landing`): `Cache-Control: public, max-age=31536000, immutable`.
  - HTML documents, `/config.js`, and manifests: `Cache-Control: no-cache, no-store, must-revalidate`.
- **Security Headers**: `X-Frame-Options` (`DENY` on landing, `SAMEORIGIN` on SPA for `silent-check-sso.html`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Content-Security-Policy` aligned with Keycloak (`localhost:8081`), API Gateway (`localhost:8080`), and Socket.IO (`localhost:9092`).

## 2. Runtime Configuration Injection (`/config.js`)

Both images include `/docker-entrypoint.d/40-generate-config.sh`, executed automatically by Nginx at container startup before serving traffic. This allows changing public endpoints without rebuilding Docker images:

- **`frontend/web` (`window.__MENTOR_CONFIG__`)**:
  - `apiBaseUrl` (`MENTOR_API_BASE_URL` / `VITE_API_BASE_URL`, default `/api/v1`)
  - `keycloakUrl` (`MENTOR_KEYCLOAK_URL` / `VITE_KEYCLOAK_URL`, default `http://localhost:8081`)
  - `keycloakRealm` (`MENTOR_KEYCLOAK_REALM` / `VITE_KEYCLOAK_REALM`, default `mentor`)
  - `keycloakClientId` (`MENTOR_KEYCLOAK_CLIENT_ID` / `VITE_KEYCLOAK_CLIENT_ID`, default `mentor-web`)
  - `socketOrigin` (`MENTOR_SOCKET_ORIGIN` / `VITE_SOCKET_ORIGIN`, default `http://localhost:9092`)
  - `socketPath` (`MENTOR_SOCKET_PATH` / `VITE_SOCKET_PATH`, default `/socket.io`)
  - `landingUrl` (`MENTOR_LANDING_URL` / `VITE_LANDING_URL`, default `http://localhost:4321`)
- **`frontend/landing` (`window.__MENTOR_CONFIG__`)**:
  - `appUrl` & `webAppBaseUrl` (`PUBLIC_APP_URL` / `MENTOR_APP_URL`, default `http://localhost:5173`)

> **Security invariant:** Never pass database passwords, `client_secret`, or private keys into `config.js` or `VITE_*` / `PUBLIC_*` variables.

## 3. Standalone Container Build & Run

### Astro Landing Page (`frontend/landing`)
```powershell
docker build -t mentor-landing:local ./frontend/landing
docker run -d --name mentor-landing -p 4321:80 `
  -e PUBLIC_APP_URL=http://localhost:5173 `
  mentor-landing:local
```

### React Web SPA (`frontend/web`, from monorepo root)
```powershell
docker build -f frontend/web/Dockerfile -t mentor-web:local .
docker run -d --name mentor-web -p 5173:80 `
  -e MENTOR_API_BASE_URL=http://localhost:8080/api/v1 `
  -e MENTOR_KEYCLOAK_URL=http://localhost:8081 `
  -e MENTOR_KEYCLOAK_REALM=mentor `
  -e MENTOR_KEYCLOAK_CLIENT_ID=mentor-web `
  -e MENTOR_SOCKET_ORIGIN=http://localhost:9092 `
  -e MENTOR_SOCKET_PATH=/socket.io `
  -e MENTOR_LANDING_URL=http://localhost:4321 `
  mentor-web:local
```

## 4. Full Stack via Docker Compose

1. Validate Compose configuration:
   ```powershell
   docker compose --env-file backend/.env --profile app config --quiet
   ```
2. Build and start infrastructure, backend, React SPA, and Astro landing:
   ```powershell
   docker compose --env-file backend/.env --profile app up --build -d
   ```

## 5. Verification Checklist

1. **Health endpoints**:
   ```powershell
   curl.exe -i http://localhost:4321/healthz
   curl.exe -i http://localhost:5173/healthz
   ```
2. **SPA history fallback & security/cache headers**:
   ```powershell
   curl.exe -I http://localhost:5173/login
   curl.exe -I http://localhost:5173/register
   curl.exe -I http://localhost:5173/profile
   curl.exe -i http://localhost:5173/config.js
   curl.exe -i http://localhost:4321/config.js
   ```
3. **Astro → React navigation & service integration**:
   - Open `http://localhost:4321`, click **Iniciar sesión** / **Registrarme** to navigate to `http://localhost:5173/login` or `/register`.
   - Authenticate via Keycloak (`http://localhost:8081`), verify `/dashboard` connectivity against API Gateway (`GET /api/v1/hello`) and Socket.IO (`/mentor` `ping` → `pong`).
4. **Automated tests & builds**:
   ```powershell
   cd frontend/web
   npm test -- --run
   npm run build
   ```
   ```powershell
   cd frontend/landing
   $env:ASTRO_TELEMETRY_DISABLED="1"
   npm run build
   ```
