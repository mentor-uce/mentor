package com.mentor;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.ObjectMapper;

/** Publish or pause a service (MEN-235) over real HTTP with a real PostgreSQL container. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({PostgreSqlTestConfiguration.class, MongoDbTestConfiguration.class, RedisTestConfiguration.class, JwtTestConfiguration.class})
class ServiceStatusHttpTests {

    @Autowired TestTokenIssuer tokens;
    @Autowired Environment environment;
    @Autowired JdbcTemplate jdbc;
    private final HttpClient client = HttpClient.newHttpClient();
    private final ObjectMapper mapper = new ObjectMapper();

    @Test void ownerPausesAndPublishesTheService() throws Exception {
        String tutor = "tutor-" + UUID.randomUUID();
        UUID id = insertService(tutor);

        var paused = patch(id, tutor, "{\"status\":\"PAUSED\"}");
        assertEquals(200, paused.statusCode());
        assertEquals("PAUSED", mapper.readTree(paused.body()).get("status").asString());
        assertFalse(isListed(id, tutor));

        var active = patch(id, tutor, "{\"status\":\"ACTIVE\"}");
        assertEquals(200, active.statusCode());
        assertEquals("ACTIVE", mapper.readTree(active.body()).get("status").asString());
        assertTrue(isListed(id, tutor));
    }

    @Test void rejectsInvalidRequests() throws Exception {
        String tutor = "tutor-" + UUID.randomUUID();
        UUID id = insertService(tutor);

        assertEquals(401, patch(id, null, "{\"status\":\"PAUSED\"}").statusCode());
        assertError(patch(id, "another-tutor", "{\"status\":\"PAUSED\"}"), 403, "NOT_SERVICE_OWNER");
        assertError(patch(UUID.randomUUID(), tutor, "{\"status\":\"PAUSED\"}"), 404, "SERVICE_NOT_FOUND");
        assertError(patch(id, tutor, "{}"), 400, "VALIDATION_ERROR");
        assertError(patch(id, tutor, "{\"status\":\"DELETED\"}"), 400, "BAD_REQUEST");
        assertTrue(isListed(id, tutor));
    }

    private UUID insertService(String tutor) {
        UUID id = UUID.randomUUID();
        jdbc.update("""
                insert into mentor_services(id,tutor_keycloak_id,title,subject,description,modality,duration_minutes,created_at,updated_at)
                values(?,?,'Calculus tutoring','Calculus','Practice session for students.','VIRTUAL',60,now(),now())
                """, id, tutor);
        return id;
    }

    private boolean isListed(UUID id, String subject) throws Exception {
        var response = send("GET", "/api/v1/services?size=100", subject, null);
        assertEquals(200, response.statusCode());
        return response.body().contains(id.toString());
    }

    private void assertError(HttpResponse<String> response, int status, String code) {
        assertEquals(status, response.statusCode());
        assertEquals(code, mapper.readTree(response.body()).get("code").asString());
    }

    private HttpResponse<String> patch(UUID id, String subject, String body) throws Exception {
        return send("PATCH", "/api/v1/services/" + id + "/status", subject, body);
    }

    private HttpResponse<String> send(String method, String path, String subject, String body) throws Exception {
        var request = HttpRequest.newBuilder(URI.create(
                "http://127.0.0.1:" + environment.getRequiredProperty("local.server.port") + path));
        if (subject != null) {
            request.header("Authorization", "Bearer " + tokens.token(
                    Map.of("sub", subject, "realm_access", Map.of("roles", List.of("TUTOR")))));
        }
        if (body != null) request.header("Content-Type", "application/json");
        request.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }
}
