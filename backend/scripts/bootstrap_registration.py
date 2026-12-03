"""Provision the backend-only registration client using operator environment credentials.

Prints no credentials. Writes the client secret only to the explicitly supplied private file.
Existing clients without this script's ownership marker are never changed.
"""
import json
import os
from pathlib import Path
import urllib.parse
import urllib.request


def provision(base, realm, username, password, output, theme=False):
    parsed = urllib.parse.urlsplit(base)
    if parsed.scheme != "https" and not (parsed.scheme == "http" and parsed.hostname in ("localhost", "127.0.0.1")):
        raise ValueError("HTTPS is required outside the loopback fixture")
    base = base.rstrip("/")
    realm_path = urllib.parse.quote(realm, safe="")
    token_body = urllib.parse.urlencode({"grant_type": "password", "client_id": "admin-cli", "username": username, "password": password}).encode()
    request = urllib.request.Request(base + "/realms/master/protocol/openid-connect/token", token_body)
    with urllib.request.urlopen(request, timeout=20) as response:
        token = json.load(response)["access_token"]

    def api(path, method="GET", body=None):
        payload = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(base + "/admin/realms/" + realm_path + path, payload,
                                     {"Authorization": "Bearer " + token, "Content-Type": "application/json"}, method=method)
        with urllib.request.urlopen(req, timeout=20) as response:
            data = response.read()
            return json.loads(data) if data else None

    client_id = "mentor-registration"
    matches = api("/clients?clientId=" + client_id)
    marker = {"mentor.provisioning.owner": "registration-bootstrap-v1"}
    if matches:
        if len(matches) != 1 or matches[0].get("attributes", {}).get("mentor.provisioning.owner") != marker["mentor.provisioning.owner"]:
            raise ValueError("An unmanaged registration client already exists; operator review is required")
        client = matches[0]
        if not client.get("enabled") or client.get("publicClient") or not client.get("serviceAccountsEnabled") or client.get("directAccessGrantsEnabled") or client.get("standardFlowEnabled"):
            raise ValueError("Existing client configuration is incompatible")
    else:
        api("/clients", "POST", {"clientId": client_id, "enabled": True, "protocol": "openid-connect",
            "publicClient": False, "serviceAccountsEnabled": True, "standardFlowEnabled": False,
            "directAccessGrantsEnabled": False, "attributes": marker})
        client = api("/clients?clientId=" + client_id)[0]
    management = api("/clients?clientId=realm-management")[0]
    account = api("/clients/" + client["id"] + "/service-account-user")
    roles = [api("/clients/" + management["id"] + "/roles/" + role) for role in ("manage-users", "view-users", "view-realm")]
    api("/users/" + account["id"] + "/role-mappings/clients/" + management["id"], "POST", roles)
    secret = api("/clients/" + client["id"] + "/client-secret")["value"]
    if theme:
        api("", "PUT", {"loginTheme": "mentor"})
    destination = Path(output)
    destination.parent.mkdir(parents=True, exist_ok=True)
    descriptor = os.open(destination, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(descriptor, "w", encoding="utf-8") as stream:
        stream.write("KEYCLOAK_ADMIN_URL=" + base + "\nKEYCLOAK_REALM=" + realm +
                     "\nKEYCLOAK_REGISTRATION_CLIENT_ID=" + client_id +
                     "\nKEYCLOAK_REGISTRATION_CLIENT_SECRET=" + secret + "\n")
    return client["id"]


if __name__ == "__main__":
    try:
        provision(os.environ["KEYCLOAK_ADMIN_URL"], os.environ.get("KEYCLOAK_REALM", "mentor"),
                  os.environ["KEYCLOAK_ADMIN"], os.environ["KEYCLOAK_ADMIN_PASSWORD"],
                  os.environ["REGISTRATION_ENV_OUTPUT"], os.environ.get("KEYCLOAK_APPLY_MENTOR_THEME") == "true")
        print("Backend registration client provisioned; private configuration written")
    except Exception as failure:
        # HTTP response bodies may contain operator data. Never echo those or environment values.
        print("Registration provisioning failed: " + type(failure).__name__)
        raise SystemExit(1)
