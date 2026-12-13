# Mentor

Peer tutoring platform for Universidad Central del Ecuador. Final project of the Software Architecture and Programming in English courses.

Monorepo: one repository, with the backend and the frontend in separate folders.

| Folder | Content |
| --- | --- |
| `backend/` | Spring Boot API (Java 21, modular monolith with DDD) and local Docker Compose |
| `frontend/web/` | Web application (React + Vite + TypeScript) |
| `frontend/landing/` | Landing page (Astro) |

Each side has its own CI/CD workflow in `.github/workflows/` that runs only when its folder changes.

Documentation (architecture, diagrams, workflow, decisions): [Confluence – MENTOR](https://kevinteno11.atlassian.net/wiki/spaces/MEN/pages/65927)

Git flow: `feature/MEN-XX-description` -> Pull Request to `develop` (QA) -> Pull Request to `main` (production). Pull Request title: `[MEN-12] feat: add DDD module structure`.

## API documentation (QA)

The QA API publishes a read-only Swagger UI. No login or token is needed to read it.

| URL | Content |
| --- | --- |
| https://d10v118i2c1mmd.cloudfront.net/swagger-ui.html | Swagger UI (redirects to `/swagger-ui/index.html`) |
| https://d10v118i2c1mmd.cloudfront.net/v3/api-docs | OpenAPI 3.1 JSON (`/v3/api-docs.yaml` for YAML) |

- Read-only: "Try it out" is disabled, and CloudFront only allows `GET` and `HEAD` on `/swagger-ui*` and `/v3/api-docs*` (other methods get HTTP 403).
- The "Servers" value is the QA API base URL, so routes appear as `/api/v1/...`.
- Business endpoints still need a Keycloak bearer token; without it they return HTTP 401.
- In production the documentation is not public. Details: [03.06 Deployment and Environments](https://kevinteno11.atlassian.net/wiki/spaces/MEN/pages/655486).
