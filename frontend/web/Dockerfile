# Mentor web app - React + Vite
# Multi-stage build using monorepo root context so `@design-system`
# (`packages/design-system`) resolves cleanly during `tsc -b && vite build`.
# Build command from monorepo root:
#   docker build -f frontend/web/Dockerfile -t mentor-web .

# ---------- Build ----------
FROM node:20-alpine AS build
WORKDIR /repo

COPY frontend/web/package*.json ./frontend/web/
WORKDIR /repo/frontend/web
RUN npm ci

WORKDIR /repo
COPY packages/design-system ./packages/design-system
COPY frontend/web ./frontend/web

WORKDIR /repo/frontend/web

# Public build-time VITE_* variables (never embed secrets or private keys)
ARG VITE_LANDING_URL=http://localhost:4321
ARG VITE_APP_URL=http://localhost:5173
ARG VITE_API_BASE_URL=http://localhost:8080/api/v1
ARG VITE_API_GATEWAY_URL=http://localhost:8080/api/v1
ARG VITE_MFE_TUTORING_URL=http://localhost:5174
ARG VITE_MFE_ADMIN_URL=http://localhost:5175
ARG VITE_KEYCLOAK_URL=http://localhost:8081
ARG VITE_KEYCLOAK_REALM=mentor
ARG VITE_KEYCLOAK_CLIENT_ID=mentor-web
ARG VITE_SOCKET_ORIGIN=http://localhost:9092
ARG VITE_SOCKET_PATH=/socket.io
ARG VITE_API_URL=http://localhost:8080/api/v1
ARG VITE_GRAPHQL_URL=http://localhost:8080/graphql
ARG VITE_WS_URL=ws://localhost:8080/ws
ARG VITE_STUN_URL=stun:stun.l.google.com:19302

ENV VITE_LANDING_URL=$VITE_LANDING_URL \
    VITE_APP_URL=$VITE_APP_URL \
    VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_API_GATEWAY_URL=$VITE_API_GATEWAY_URL \
    VITE_MFE_TUTORING_URL=$VITE_MFE_TUTORING_URL \
    VITE_MFE_ADMIN_URL=$VITE_MFE_ADMIN_URL \
    VITE_KEYCLOAK_URL=$VITE_KEYCLOAK_URL \
    VITE_KEYCLOAK_REALM=$VITE_KEYCLOAK_REALM \
    VITE_KEYCLOAK_CLIENT_ID=$VITE_KEYCLOAK_CLIENT_ID \
    VITE_SOCKET_ORIGIN=$VITE_SOCKET_ORIGIN \
    VITE_SOCKET_PATH=$VITE_SOCKET_PATH \
    VITE_API_URL=$VITE_API_URL \
    VITE_GRAPHQL_URL=$VITE_GRAPHQL_URL \
    VITE_WS_URL=$VITE_WS_URL \
    VITE_STUN_URL=$VITE_STUN_URL

RUN npm run build

# ---------- Serve ----------
FROM nginx:1.27-alpine

COPY frontend/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY frontend/web/docker-entrypoint.d/40-generate-config.sh /docker-entrypoint.d/40-generate-config.sh
COPY --from=build /repo/frontend/web/dist /usr/share/nginx/html

RUN chmod +x /docker-entrypoint.d/40-generate-config.sh

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz >/dev/null || exit 1
