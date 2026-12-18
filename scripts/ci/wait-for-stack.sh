#!/usr/bin/env bash
# Waits, with a deadline, until every service of docker-compose.ci.yml answers (MEN-71).
# No fixed sleeps: it polls each endpoint and fails with a clear message if one never comes up.
#
# Usage: bash scripts/ci/wait-for-stack.sh [timeout-seconds]      (default 300)
set -euo pipefail

TIMEOUT="${1:-300}"
REALM="${KEYCLOAK_REALM:-mentor}"
KEYCLOAK_URL="${KEYCLOAK_URL:-http://localhost:8081}"
API_URL="${API_URL:-http://localhost:8080}"
WEB_URL="${WEB_URL:-http://localhost:5173}"

deadline=$(( $(date +%s) + TIMEOUT ))
failed=0

wait_for() {  # $1 label  $2 url  $3 text that must appear in the response
  local label="$1" url="$2" expect="$3" body=""
  printf 'Waiting for %-12s %s\n' "$label" "$url"
  while :; do
    body="$(curl -fsS --max-time 5 "$url" 2>/dev/null || true)"
    if [ -n "$body" ] && printf '%s' "$body" | grep -q "$expect"; then
      echo "  OK: $label is ready"
      return 0
    fi
    if [ "$(date +%s)" -ge "$deadline" ]; then
      echo "  TIMEOUT: $label did not become ready within ${TIMEOUT}s ($url)" >&2
      failed=1
      return 1
    fi
    sleep 3
  done
}

wait_for "keycloak" "$KEYCLOAK_URL/realms/$REALM/.well-known/openid-configuration" '"issuer"' || true
wait_for "backend"  "$API_URL/actuator/health" '"status":"UP"' || true
wait_for "web app"  "$WEB_URL/healthz" '' || true
wait_for "web config" "$WEB_URL/config.js" 'apiBaseUrl' || true

if [ "$failed" -ne 0 ]; then
  echo "The stack is not ready." >&2
  exit 1
fi
echo "The whole stack is ready."
