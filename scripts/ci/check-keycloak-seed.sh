#!/usr/bin/env bash
# Checks that the realm "mentor" and its test users were loaded into Keycloak (MEN-71).
# The realm comes from backend/docker/keycloak/mentor-realm.json, imported when Keycloak starts.
#
# Reads KEYCLOAK_ADMIN and KEYCLOAK_ADMIN_PASSWORD from the environment (see scripts/ci/ci.env).
set -euo pipefail

KEYCLOAK_URL="${KEYCLOAK_URL:-http://localhost:8081}"
REALM="${KEYCLOAK_REALM:-mentor}"
ADMIN="${KEYCLOAK_ADMIN:?Set KEYCLOAK_ADMIN (source scripts/ci/ci.env)}"
ADMIN_PASSWORD="${KEYCLOAK_ADMIN_PASSWORD:?Set KEYCLOAK_ADMIN_PASSWORD (source scripts/ci/ci.env)}"

token="$(curl -fsS --max-time 15 "$KEYCLOAK_URL/realms/master/protocol/openid-connect/token" \
  --data-urlencode "grant_type=password" --data-urlencode "client_id=admin-cli" \
  --data-urlencode "username=$ADMIN" --data-urlencode "password=$ADMIN_PASSWORD" | jq -r '.access_token')"
[ -n "$token" ] && [ "$token" != "null" ] || { echo "Could not get a Keycloak admin token." >&2; exit 1; }

api() { curl -fsS --max-time 15 -H "Authorization: Bearer $token" "$KEYCLOAK_URL/admin/realms/$REALM$1"; }

api "" | jq -e '.realm == "'"$REALM"'" and .enabled == true' >/dev/null \
  || { echo "Realm $REALM is missing or disabled." >&2; exit 1; }
echo "OK: realm $REALM is loaded"

api "/clients?clientId=mentor-web" | jq -e 'length == 1 and .[0].publicClient == true' >/dev/null \
  || { echo "Public client mentor-web is missing." >&2; exit 1; }
echo "OK: client mentor-web exists (public, PKCE)"

status=0
for user in student.local tutor.local admin.local; do
  if api "/users?username=$user&exact=true" | jq -e 'length == 1 and .[0].enabled == true' >/dev/null; then
    echo "OK: test user $user exists"
  else
    echo "MISSING: test user $user" >&2
    status=1
  fi
done

for role in STUDENT TUTOR ADMIN; do
  if api "/roles/$role" >/dev/null 2>&1; then echo "OK: role $role exists"; else echo "MISSING: role $role" >&2; status=1; fi
done

exit "$status"
