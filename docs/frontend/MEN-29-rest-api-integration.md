# MEN-29: REST API Client & API Gateway Integration (`frontend/web`)

This document describes how the Mentor Web SPA (`frontend/web`) resolves the API Gateway base URL at runtime, isolates HTTP transport behind Hexagonal Architecture ports and adapters, and validates connectivity and catalog consumption.

## 1. Runtime Configuration (`window.__MENTOR_CONFIG__`)

The SPA resolves its API Gateway base URL via `resolveRuntimeConfig()` in `frontend/web/src/config/runtime.ts` using the following precedence order:

1. `window.__MENTOR_CONFIG__.apiBaseUrl` (injected at deploy time via `public/config.js` loaded in `index.html`)
2. `window.__MENTOR_CONFIG__.apiGatewayUrl`
3. `import.meta.env.VITE_API_BASE_URL`
4. `import.meta.env.VITE_API_GATEWAY_URL`
5. Default fallback: `'/api/v1'`

### Files involved
- `frontend/web/public/config.js`: Initializes `window.__MENTOR_CONFIG__`. Leave `apiBaseUrl` unset during local Vite development so `.env` values apply, or overwrite this file in container/Nginx deployments without rebuilding the Vite bundle.
- `frontend/web/index.html`: Loads `<script src="/config.js"></script>` before `/src/main.tsx`.
- `frontend/web/src/vite-env.d.ts`: Defines `MentorRuntimeConfig`, `Window.__MENTOR_CONFIG__`, and `VITE_API_BASE_URL`.
- `frontend/web/.env.example`: Documents `VITE_API_BASE_URL=http://localhost:8080/api/v1`.

> **Security rule:** Never place secrets, client credentials, or internal microservice hostnames inside `public/config.js` or `VITE_*` variables.

## 2. Hexagonal Architecture (Contracts, Ports, Adapters & Queries)

UI components and feature modules never call `fetch` or `axios` directly:

- **Contracts & Shared HTTP Client (`src/services/api/`)**:
  - `contracts.ts`: OpenAPI v1 DTOs aligned with the backend (`HelloResponseDto`, `CatalogCategoryDto`, `CatalogSubjectDto`, `ApiErrorResponseDto`, `ApiRequestOptions`). Designed so future `packages/contracts` and `packages/api-client` packages can be re-exported without breaking callers.
  - `apiClient.ts`: Exports `apiClient` / `httpClient` configured with `baseURL: runtimeConfig.apiBaseUrl`, `Content-Type: application/json`, `Accept: application/json`, `responseType: 'json'`, `buildApiRequestConfig` (`AbortSignal` + `Idempotency-Key`), and an in-memory `setAuthTokenProvider` (`Authorization: Bearer <token>`). Zero `localStorage`, `sessionStorage`, or `document.cookie` usage.
  - `apiError.ts`: Normalizes cancelled requests (`isAborted`), timeouts (`isTimeout`), network failures (`isNetworkError`), and HTTP status codes (`400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`, `503`) into `ApiGatewayError`.
- **Ports (`src/ports/`)**:
  - `gatewayPort.ts` (`GatewayPort`) and `catalogPort.ts` (`CatalogPort`) define transport-agnostic application contracts.
- **Adapters (`src/adapters/`)**:
  - `gatewayApiAdapter.ts` (`GatewayApiAdapter`): Calls `GET /api/v1/hello`.
  - `catalogApiAdapter.ts` (`CatalogApiAdapter`): Calls `GET /api/v1/catalog/categories` and `GET /api/v1/catalog/subjects`, normalizing empty `[]` responses.
- **TanStack Query Hooks & UI (`src/features/`)**:
  - `features/gateway/hooks/useGatewayQueries.ts` (`useGatewayHelloQuery`)
  - `features/catalog/hooks/useCatalogQueries.ts` (`useCatalogCategoriesQuery`, `useCatalogSubjectsQuery`, `mapCatalogErrorToFeedback`)
  - `features/catalog/components/GatewayCatalogStatusPanel.tsx`: Mounted on `/dashboard` in `AppRouter.tsx`.

## 3. Local Environment & Validation

1. **Start backend services (API Gateway + Keycloak + PostgreSQL)**:
   ```powershell
   cd backend
   docker compose up -d
   ```
   - API Gateway: `http://localhost:8080` (Swagger UI: `http://localhost:8080/swagger-ui.html`, Health: `http://localhost:8080/actuator/health`, Public check: `GET http://localhost:8080/api/v1/hello`)
   - Keycloak: `http://localhost:8081`

2. **Configure and run `frontend/web`**:
   ```powershell
   cd frontend/web
   Copy-Item .env.example .env
   npm install
   npm run dev
   ```
   Open `http://localhost:5173/dashboard` to inspect live API Gateway connectivity (`/api/v1/hello`) and catalog status (`/api/v1/catalog/categories` and `/api/v1/catalog/subjects`).

3. **Run automated REST integration tests and production build**:
   ```powershell
   cd frontend/web
   npm test
   npm run build
   ```
