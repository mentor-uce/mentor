#!/bin/sh
# Generates /usr/share/nginx/html/config.js at container startup from public
# runtime environment variables. Never include secrets, DB passwords, or
# client_secret values here.
set -eu

escape_js() {
  printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'
}

API_BASE_URL="${MENTOR_API_BASE_URL:-${VITE_API_BASE_URL:-${VITE_API_GATEWAY_URL:-/api/v1}}}"
KEYCLOAK_URL="${MENTOR_KEYCLOAK_URL:-${VITE_KEYCLOAK_URL:-http://localhost:8081}}"
KEYCLOAK_REALM="${MENTOR_KEYCLOAK_REALM:-${VITE_KEYCLOAK_REALM:-mentor}}"
KEYCLOAK_CLIENT_ID="${MENTOR_KEYCLOAK_CLIENT_ID:-${VITE_KEYCLOAK_CLIENT_ID:-mentor-web}}"
SOCKET_ORIGIN="${MENTOR_SOCKET_ORIGIN:-${VITE_SOCKET_ORIGIN:-http://localhost:9092}}"
SOCKET_PATH="${MENTOR_SOCKET_PATH:-${VITE_SOCKET_PATH:-/socket.io}}"
LANDING_URL="${MENTOR_LANDING_URL:-${VITE_LANDING_URL:-http://localhost:4321}}"

cat <<EOF > /usr/share/nginx/html/config.js
window.__MENTOR_CONFIG__ = Object.freeze({
  apiBaseUrl: "$(escape_js "$API_BASE_URL")",
  keycloakUrl: "$(escape_js "$KEYCLOAK_URL")",
  keycloakRealm: "$(escape_js "$KEYCLOAK_REALM")",
  keycloakClientId: "$(escape_js "$KEYCLOAK_CLIENT_ID")",
  socketOrigin: "$(escape_js "$SOCKET_ORIGIN")",
  socketPath: "$(escape_js "$SOCKET_PATH")",
  landingUrl: "$(escape_js "$LANDING_URL")"
});
EOF
