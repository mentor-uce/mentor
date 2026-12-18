# MEN-30: Keycloak Authentication & Protected REST API Validation

This document summarizes the technical findings, security verification, endpoint validation matrix, and end-to-end execution guide for Keycloak OIDC + PKCE authentication and protected REST API integration in `frontend/web`.

## 1. OIDC + PKCE Architecture & Runtime Configuration

- **Identity Provider**: Keycloak (`mentor` realm, configured in `backend/docker/keycloak/mentor-realm.json`).
- **Public OIDC Client**: `mentor-web` (`publicClient: true`, `standardFlowEnabled: true`, `implicitFlowEnabled: false`, `directAccessGrantsEnabled: false`, `pkce.code.challenge.method: "S256"`).
- **Configured Local Origins & Redirect URIs**:
  - `redirectUris`: `http://localhost:5173/*`, `http://127.0.0.1:5173/*`, `http://localhost:4321/*`, `http://127.0.0.1:4321/*`
  - `webOrigins`: `http://localhost:5173`, `http://127.0.0.1:5173`, `http://localhost:4321`, `http://127.0.0.1:4321`
- **SPA Runtime Resolution (`frontend/web/src/config/runtime.ts` & `public/config.js`)**:
  - `keycloakUrl`, `keycloakRealm`, `keycloakClientId`, and `apiBaseUrl` resolve in priority order from `window.__MENTOR_CONFIG__` → `VITE_*` environment variables → safe local defaults (`http://localhost:8081`, `mentor`, `mentor-web`, `/api/v1`).
- **Singleton OIDC Client (`frontend/web/src/features/identity/services/keycloakClient.ts`)**:
  - Configured with `pkceMethod: 'S256'`, `checkLoginIframe: false`, `onLoad: 'check-sso'`, and `silentCheckSsoRedirectUri`.
  - `AuthProvider` registers `keycloakClient.onTokenExpired` to attempt silent `ensureFreshAccessToken(30)` refresh and transitions cleanly to `/login?reason=session_expired` when refresh fails.

## 2. Endpoint Validation Matrix, Roles & Test Accounts

### Protected Identity Endpoint (`GET /api/v1/users/me`)
All authenticated requests carry `Authorization: Bearer <token>` from `tokenMemoryStore` (`apiClient.ts`) and map `UserProfileResponseDto` via `mapUserProfileDto` (`identityApi.ts`), supporting both `emailVerified` and `isVerified`.

| Scenario / Status | Frontend Behavior |
| --- | --- |
| `200 OK` | Maps `id`, `email`, `fullName`, `career`, `roles`, and `emailVerified` (`emailVerified ?? isVerified`), updates `useAuthStore` and `useAppStore.activeContext`. |
| Missing token | `Authorization` header is omitted; `RequireAuth` redirects to `/login?redirect=...`. |
| `401 Unauthorized` | `setAuthFailureHandler` clears in-memory tokens, flags `sessionExpired = true`, and redirects to `/login?reason=session_expired`. |
| `403 Forbidden` | `setAuthFailureHandler` and `ProfilePage` redirect to `/unauthorized`, displaying active roles and safe return actions. |
| Unverified account (`emailVerified: false`) | `RequireVerified` redirects protected routes (`/tutor/*`, `/admin/*`) to `/verify-email?email=...`. |
| `503 Service Unavailable` / Network error | `AuthProvider` falls back to JWT claims during bootstrap (with `email_verified ?? false`), and UI queries render a controlled `AlertBanner` with retry. |

### Roles & Local Realm Accounts (`mentor-realm.json`)
Roles are derived strictly from backend responses and Keycloak JWT claims (`STUDENT`, `TUTOR`, `ADMIN`) with zero client-side role escalation:

| Username | Realm Roles | Email Verified | Protected Routes Accessible |
| --- | --- | --- | --- |
| `student.local` | `STUDENT` | `true` | `/dashboard`, `/profile` |
| `tutor.local` | `TUTOR` (composite includes `STUDENT`) | `true` | `/dashboard`, `/profile`, `/tutor/*` |
| `admin.local` | `ADMIN` | `true` | `/dashboard`, `/profile`, `/admin/*` |

*(Passwords for local realm users are injected via `${MENTOR_TEST_*_PASSWORD}` environment variables in Docker Compose and never committed to the repository.)*

## 3. Security Verification

- **Strict In-Memory Token Storage**: Zero executable references to `localStorage`, `sessionStorage`, or `document.cookie` in `frontend/web/src`. Tokens live exclusively in `tokenMemoryStore.ts` and `useAuthStore.ts`.
- **OIDC Callback Sanitization**: `AuthProvider.tsx` runs `cleanOidcCallbackParams()` in a `finally` block using `window.history.replaceState` to strip `code`, `state`, `session_state`, and `iss` immediately after `initKeycloak()`.
- **Log & Error Sanitization**: `logSanitizer.ts` (`sanitizeSensitiveText`, `sanitizeLogPayload`) redacts JWTs (`eyJ...`), `Bearer <token>` headers, OAuth query parameters, and credentials before any error reaches `ApiGatewayError` or `AuthProvider` state.
- **RBAC Guard Isolation**: `AppRouter.tsx` enforces `RequireAuth`, `RequireVerified`, and `RequireRole` across `/dashboard`, `/profile`, `/tutor/*`, and `/admin/*`; `SidebarNavigation` and `DashboardHomeView` reflect only authorized roles.

## 4. Local End-to-End Validation & Automated Test Suite

1. **Start Backend & Keycloak (`backend/`)**:
   ```powershell
   cd backend
   docker compose up -d
   ```
   - Keycloak Admin / OIDC: `http://localhost:8081` (`mentor` realm)
   - API Gateway: `http://localhost:8080/api/v1`

2. **Start React Web SPA (`frontend/web/`)**:
   ```powershell
   cd frontend/web
   Copy-Item .env.example .env
   npm install
   npm run dev
   ```
   - Open `http://localhost:5173/login`, authenticate with `student.local`, `tutor.local`, or `admin.local`, verify clean URL after OIDC callback, inspect DevTools Application tab (empty `localStorage`/`sessionStorage`/`Cookies`), and test `/dashboard`, `/profile`, `/tutor`, `/admin`, and `/unauthorized`.

3. **Run Automated Tests & Production Builds**:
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
