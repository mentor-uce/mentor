# Keycloak image for the QA/production ECS task: the Mentor realm is baked in,
# because Fargate cannot bind-mount files the way docker-compose does.
FROM quay.io/keycloak/keycloak:26.0
COPY mentor-realm.json /opt/keycloak/data/import/mentor-realm.json
COPY themes/ /opt/keycloak/themes/
CMD ["start-dev", "--import-realm"]
