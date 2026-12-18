#!/bin/sh
# Generates /usr/share/nginx/html/config.js at container startup for the Astro
# landing page using public React SPA origin variables only (no secrets).
set -eu

escape_js() {
  printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'
}

APP_URL="${PUBLIC_APP_URL:-${MENTOR_APP_URL:-${MENTOR_WEB_APP_BASE_URL:-http://localhost:5173}}}"

cat <<EOF > /usr/share/nginx/html/config.js
window.__MENTOR_CONFIG__ = Object.freeze({
  appUrl: "$(escape_js "$APP_URL")",
  webAppBaseUrl: "$(escape_js "$APP_URL")"
});
EOF
