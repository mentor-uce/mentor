"""Read ECS authentication configuration names without exposing their values."""
import json
import os
import subprocess
import urllib.request
import urllib.parse


def aws(*arguments):
    result = subprocess.run(["aws", *arguments, "--output", "json"], check=True, capture_output=True, text=True)
    return json.loads(result.stdout)


cluster = os.environ["ECS_CLUSTER"]
services = [os.environ["ECS_SERVICE"]]
for start in range(0, len(services), 10):
    for service in aws("ecs", "describe-services", "--cluster", cluster, "--services", *services[start:start+10])["services"]:
        task = aws("ecs", "describe-task-definition", "--task-definition", service["taskDefinition"])["taskDefinition"]
        for container in task["containerDefinitions"]:
            print(json.dumps({"service": service["serviceName"], "container": container["name"],
                "image": container["image"],
                "environmentNames": sorted(item["name"] for item in container.get("environment", [])),
                "secretNames": sorted(item["name"] for item in container.get("secrets", [])),
                "mountCount": len(container.get("mountPoints", []))}))
            if container["name"] == "keycloak":
                environment = {item["name"]: item["value"] for item in container.get("environment", [])}
                reference = next(item["valueFrom"] for item in container["secrets"] if item["name"] == "KC_BOOTSTRAP_ADMIN_PASSWORD")
                try:
                    if ":secretsmanager:" in reference:
                        parts = reference.split(":")
                        secret_arn = ":".join(parts[:7])
                        value = aws("secretsmanager", "get-secret-value", "--secret-id", secret_arn)["SecretString"]
                        if len(parts) > 7 and parts[7]:
                            value = json.loads(value)[parts[7]]
                    else:
                        value = aws("ssm", "get-parameter", "--name", reference, "--with-decryption")["Parameter"]["Value"]
                    body = urllib.parse.urlencode({"grant_type": "password", "client_id": "admin-cli",
                        "username": environment["KC_BOOTSTRAP_ADMIN_USERNAME"], "password": value}).encode()
                    endpoint = os.environ["KEYCLOAK_URL"].rstrip("/") + "/realms/master/protocol/openid-connect/token"
                    with urllib.request.urlopen(urllib.request.Request(endpoint, body), timeout=20) as response:
                        assert json.load(response).get("access_token")
                    print("Keycloak operator credentials resolved from AWS and authentication verified; no values disclosed")
                except Exception as failure:
                    category = type(failure).__name__
                    if isinstance(failure, subprocess.CalledProcessError):
                        category = "AWS_ACCESS_DENIED" if "AccessDenied" in (failure.stderr or "") else "AWS_SECRET_LOOKUP_FAILED"
                    print("Keycloak operator access check failed: " + category)
                    raise SystemExit(1)
