"""Read ECS authentication configuration names without exposing their values."""
import json
import os
import subprocess


def aws(*arguments):
    result = subprocess.run(["aws", *arguments, "--output", "json"], check=True, capture_output=True, text=True)
    return json.loads(result.stdout)


cluster = os.environ["ECS_CLUSTER"]
services = aws("ecs", "list-services", "--cluster", cluster)["serviceArns"]
for start in range(0, len(services), 10):
    for service in aws("ecs", "describe-services", "--cluster", cluster, "--services", *services[start:start+10])["services"]:
        task = aws("ecs", "describe-task-definition", "--task-definition", service["taskDefinition"])["taskDefinition"]
        for container in task["containerDefinitions"]:
            print(json.dumps({"service": service["serviceName"], "container": container["name"],
                "image": container["image"],
                "environmentNames": sorted(item["name"] for item in container.get("environment", [])),
                "secretNames": sorted(item["name"] for item in container.get("secrets", []))}))
