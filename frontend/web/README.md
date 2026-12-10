# Mentor – Frontend

Mentor web app (React + Vite + TypeScript) and landing page (Astro, in `frontend/landing/`). Part of **Mentor – Learn and teach among peers** (Universidad Central del Ecuador).

- API and local environment (Docker Compose): `backend` of this monorepo
- **Documentation (architecture, diagrams, workflow): [Confluence – MENTOR](https://kevinteno11.atlassian.net/wiki/spaces/MEN/pages/65927)**

## Run locally

The Vite project goes in the root of this repository (`npm create vite@latest . -- --template react-ts`) and the Astro project in `landing/`.

1. Copy the environment variables (never commit `.env`):
   ```bash
   cp .env.example .env
   ```
2. Web app (http://localhost:5173):
   ```bash
   npm install
   npm run dev
   npm test        # Vitest (REST integration tests)
   npm run build   # TypeScript + Vite production build
   ```
3. Landing page (http://localhost:4321):
   ```bash
   cd ../landing
   npm install
   npm run dev
   ```

The API, databases and Keycloak start from `backend` with `docker compose up -d`.

## Storybook (MEN-129)

Storybook renders UI components in isolation with the same Tailwind setup and `@mentor/design-system` tokens as the app (http://localhost:6006):

```bash
npm run storybook         # dev server
npm run build-storybook   # static build in storybook-static/ (ignored by git)
```

Stories live next to their components as `*.stories.tsx` under `src/`. The `Design System/Tokens` page shows the official colors, gradients, typography, radii and shadows.

## Runtime API Gateway Configuration & REST Integration

- Runtime URL resolution uses `window.__MENTOR_CONFIG__` (`public/config.js`) with fallback to `VITE_API_BASE_URL` and `/api/v1`.
- All REST calls flow through `src/ports/` and `src/adapters/` backed by `src/services/api/apiClient.ts` (`httpClient`) with in-memory `Authorization: Bearer <token>` injection (no `localStorage`, `sessionStorage`, or `document.cookie`).
- See [MEN-29 REST API Integration Guide](../../docs/frontend/MEN-29-rest-api-integration.md) for full configuration, architecture, and local validation steps.
