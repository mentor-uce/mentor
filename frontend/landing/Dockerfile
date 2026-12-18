# Mentor landing page - Astro
# Multi-stage build: compile the static site, serve it with Nginx.

# ---------- Build ----------
FROM node:20-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

ARG PUBLIC_APP_URL=http://localhost:5173
ENV PUBLIC_APP_URL=$PUBLIC_APP_URL \
    ASTRO_TELEMETRY_DISABLED=1

RUN npm run build

# ---------- Serve ----------
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY docker-entrypoint.d/40-generate-config.sh /docker-entrypoint.d/40-generate-config.sh
COPY --from=build /app/dist /usr/share/nginx/html

RUN chmod +x /docker-entrypoint.d/40-generate-config.sh

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz >/dev/null || exit 1
