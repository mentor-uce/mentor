package com.mentor;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.core.env.Environment;
import tools.jackson.databind.ObjectMapper;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"mentor.cors.allowed-origins=https://web.example.invalid", "mentor.seed-users.enabled=true"})
@Import({PostgreSqlTestConfiguration.class, MongoDbTestConfiguration.class, RedisTestConfiguration.class, JwtTestConfiguration.class})
class UserProfileHttpTests {
    @Autowired TestTokenIssuer tokens;
    @Autowired Environment environment;
    private final HttpClient client = HttpClient.newHttpClient();
    private final ObjectMapper mapper = new ObjectMapper();

    @Test void profileRequiresAValidAccessToken() throws Exception {
        assertEquals(401, get(null).statusCode());
        assertEquals(401, get("invalid-token").statusCode());
    }

    @Test void profileMatchesTheFrontendContractWithoutLeakingClaims() throws Exception {
        var response = get(tokens.token(Map.of("name", "Local Student", "email_verified", true,
                "private_claim", "never-public")));
        assertEquals(200, response.statusCode());
        var body = mapper.readTree(response.body());
        assertEquals("student-id", body.get("id").asString());
        assertEquals("Local Student", body.get("fullName").asString());
        assertEquals("student@example.invalid", body.get("email").asString());
        assertTrue(body.get("emailVerified").asBoolean());
        assertEquals(mapper.readTree("[\"STUDENT\"]"), body.get("roles"));
        assertFalse(response.body().contains("never-public"));
        assertFalse(response.headers().firstValue("Set-Cookie").isPresent());
        assertTrue(response.headers().firstValue("Cache-Control").orElse("").contains("no-store"));
    }

    @Test void deployedFrontendCanPreflightAuthorizationAndReadUnauthorizedResponse() throws Exception {
        var request = HttpRequest.newBuilder(uri()).header("Origin", "https://web.example.invalid")
                .header("Access-Control-Request-Method", "GET")
                .header("Access-Control-Request-Headers", "authorization,content-type")
                .method("OPTIONS", HttpRequest.BodyPublishers.noBody()).build();
        var response = client.send(request, HttpResponse.BodyHandlers.ofString());
        assertEquals(200, response.statusCode());
        assertEquals("https://web.example.invalid", response.headers().firstValue("Access-Control-Allow-Origin").orElse(""));
        assertTrue(response.headers().firstValue("Access-Control-Allow-Headers").orElse("").toLowerCase().contains("authorization"));
        var unauthorized = client.send(HttpRequest.newBuilder(uri()).header("Origin", "https://web.example.invalid").GET().build(), HttpResponse.BodyHandlers.ofString());
        assertEquals(401, unauthorized.statusCode());
        assertEquals("https://web.example.invalid", unauthorized.headers().firstValue("Access-Control-Allow-Origin").orElse(""));
    }

    @Test void untrustedOriginCannotPreflightProfile() throws Exception {
        var request = HttpRequest.newBuilder(uri()).header("Origin", "https://untrusted.invalid")
                .header("Access-Control-Request-Method", "GET").method("OPTIONS", HttpRequest.BodyPublishers.noBody()).build();
        assertEquals(403, client.send(request, HttpResponse.BodyHandlers.ofString()).statusCode());
    }

    private URI uri() {
        return URI.create("http://127.0.0.1:" + environment.getRequiredProperty("local.server.port") + "/api/v1/users/me");
    }

    private HttpResponse<String> get(String token) throws Exception {
        var request = HttpRequest.newBuilder(uri());
        if (token != null) request.header("Authorization", "Bearer " + token);
        return client.send(request.GET().build(), HttpResponse.BodyHandlers.ofString());
    }
}
