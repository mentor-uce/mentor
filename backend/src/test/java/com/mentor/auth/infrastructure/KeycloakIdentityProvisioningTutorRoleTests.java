package com.mentor.auth.infrastructure;

import static org.junit.jupiter.api.Assertions.*;

import com.mentor.auth.application.RegistrationFailure;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

class KeycloakIdentityProvisioningTutorRoleTests {

    private HttpServer server;

    @AfterEach
    void tearDown() {
        if (server != null) {
            server.stop(0);
        }
    }

    @Test
    void assignsTutorRoleWhenNotYetPresent() throws IOException {
        AtomicBoolean roleMapped = new AtomicBoolean(false);
        server = HttpServer.create(new InetSocketAddress(0), 0);
        server.createContext("/realms/mentor/protocol/openid-connect/token", exchange ->
                respondJson(exchange, 200, "{\"access_token\":\"test-admin-token\"}"));
        server.createContext("/admin/realms/mentor/users/user-1/role-mappings/realm", exchange -> {
            if ("GET".equalsIgnoreCase(exchange.getRequestMethod())) {
                respondJson(exchange, 200, "[]");
            } else {
                roleMapped.set(true);
                exchange.sendResponseHeaders(204, -1);
                exchange.close();
            }
        });
        server.createContext("/admin/realms/mentor/roles/TUTOR", exchange ->
                respondJson(exchange, 200, "{\"id\":\"role-tutor\",\"name\":\"TUTOR\"}"));
        server.start();

        var provisioning = new KeycloakIdentityProvisioning(
                "http://localhost:" + server.getAddress().getPort(),
                "mentor",
                "mentor-registration",
                "secret",
                false
        );

        assertTrue(provisioning.assignTutorRole("user-1"));
        assertTrue(roleMapped.get());
    }

    @Test
    void returnsFalseWhenRoleAlreadyMapped() throws IOException {
        AtomicBoolean roleMapped = new AtomicBoolean(false);
        server = HttpServer.create(new InetSocketAddress(0), 0);
        server.createContext("/realms/mentor/protocol/openid-connect/token", exchange ->
                respondJson(exchange, 200, "{\"access_token\":\"test-admin-token\"}"));
        server.createContext("/admin/realms/mentor/users/user-1/role-mappings/realm", exchange -> {
            if ("GET".equalsIgnoreCase(exchange.getRequestMethod())) {
                respondJson(exchange, 200, "[{\"id\":\"role-tutor\",\"name\":\"TUTOR\"}]");
            } else {
                roleMapped.set(true);
                exchange.sendResponseHeaders(204, -1);
                exchange.close();
            }
        });
        server.start();

        var provisioning = new KeycloakIdentityProvisioning(
                "http://localhost:" + server.getAddress().getPort(),
                "mentor",
                "mentor-registration",
                "secret",
                false
        );

        assertFalse(provisioning.assignTutorRole("user-1"));
        assertFalse(roleMapped.get());
    }

    @Test
    void throws404WhenUserIdentityNotFoundInKeycloak() throws IOException {
        server = HttpServer.create(new InetSocketAddress(0), 0);
        server.createContext("/realms/mentor/protocol/openid-connect/token", exchange ->
                respondJson(exchange, 200, "{\"access_token\":\"test-admin-token\"}"));
        server.createContext("/admin/realms/mentor/users/missing-user/role-mappings/realm", exchange ->
                respondJson(exchange, 404, "{\"error\":\"User not found\"}"));
        server.start();

        var provisioning = new KeycloakIdentityProvisioning(
                "http://localhost:" + server.getAddress().getPort(),
                "mentor",
                "mentor-registration",
                "secret",
                false
        );

        RegistrationFailure ex = assertThrows(RegistrationFailure.class,
                () -> provisioning.assignTutorRole("missing-user"));

        assertEquals(404, ex.status());
    }

    @Test
    void throws503WhenKeycloakIsUnavailable() throws IOException {
        server = HttpServer.create(new InetSocketAddress(0), 0);
        server.createContext("/realms/mentor/protocol/openid-connect/token", exchange ->
                respondJson(exchange, 500, "{\"error\":\"server_error\"}"));
        server.start();

        var provisioning = new KeycloakIdentityProvisioning(
                "http://localhost:" + server.getAddress().getPort(),
                "mentor",
                "mentor-registration",
                "secret",
                false
        );

        RegistrationFailure ex = assertThrows(RegistrationFailure.class,
                () -> provisioning.assignTutorRole("user-1"));

        assertEquals(503, ex.status());
    }

    private static void respondJson(com.sun.net.httpserver.HttpExchange exchange, int status, String body)
            throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().add("Content-Type", "application/json");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }
}