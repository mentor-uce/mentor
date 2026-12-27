package com.mentor.auth.infrastructure;

import com.mentor.auth.application.RegistrationFailure;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

/** MEN-217: only existing, unverified accounts receive a new verification email. */
class KeycloakIdentityProvisioningResendTests {
    private final AtomicInteger emails = new AtomicInteger();
    private HttpServer server;
    private String users = "[]";
    private int emailStatus = 204;

    @BeforeEach void startKeycloakStub() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/realms/mentor/protocol/openid-connect/token",
                exchange -> respond(exchange, 200, "{\"access_token\":\"test-admin-token\"}"));
        server.createContext("/admin/realms/mentor/users", exchange -> {
            assertEquals("email=student@uce.edu.ec&exact=true", exchange.getRequestURI().getQuery());
            respond(exchange, 200, users);
        });
        server.createContext("/admin/realms/mentor/users/user-1/execute-actions-email", exchange -> {
            emails.incrementAndGet();
            respond(exchange, emailStatus, "");
        });
        server.start();
    }

    @AfterEach void stopKeycloakStub() { server.stop(0); }

    @Test void unverifiedAccountReceivesANewEmail() {
        users = "[{\"id\":\"user-1\",\"emailVerified\":false}]";
        provisioning(true).resendVerification("student@uce.edu.ec");
        assertEquals(1, emails.get());
    }

    @Test void verifiedAndUnknownAccountsReceiveNothingAndLookTheSame() {
        provisioning(true).resendVerification("student@uce.edu.ec");
        users = "[{\"id\":\"user-1\",\"emailVerified\":true}]";
        provisioning(true).resendVerification("student@uce.edu.ec");
        assertEquals(0, emails.get());
    }

    @Test void failedDeliveryDoesNotRevealThatTheAccountExists() {
        users = "[{\"id\":\"user-1\",\"emailVerified\":false}]";
        emailStatus = 500;
        assertDoesNotThrow(() -> provisioning(true).resendVerification("student@uce.edu.ec"));
        assertEquals(1, emails.get());
    }

    @Test void disabledVerificationEmailsReturn503() {
        var failure = assertThrows(RegistrationFailure.class,
                () -> provisioning(false).resendVerification("student@uce.edu.ec"));
        assertEquals(503, failure.status());
        assertEquals(0, emails.get());
    }

    private KeycloakIdentityProvisioning provisioning(boolean sendEmail) {
        return new KeycloakIdentityProvisioning("http://127.0.0.1:" + server.getAddress().getPort(),
                "mentor", "mentor-registration", "secret", sendEmail);
    }

    private static void respond(HttpExchange exchange, int status, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().add("Content-Type", "application/json");
        exchange.sendResponseHeaders(status, bytes.length == 0 ? -1 : bytes.length);
        if (bytes.length > 0) exchange.getResponseBody().write(bytes);
        exchange.close();
    }
}
