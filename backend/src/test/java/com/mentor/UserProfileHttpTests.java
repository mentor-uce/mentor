package com.mentor;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.ObjectMapper;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"mentor.cors.allowed-origins=https://web.example.invalid", "mentor.seed-users.enabled=true"})
@Import({PostgreSqlTestConfiguration.class, MongoDbTestConfiguration.class, RedisTestConfiguration.class, JwtTestConfiguration.class})
class UserProfileHttpTests {
    @Autowired TestTokenIssuer tokens;
    @Autowired Environment environment;
    @Autowired JdbcTemplate jdbc;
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

    @Test void publicProfileIsReadableByAnyAuthenticatedUserWithoutTheEmail() throws Exception {
        String id = UUID.randomUUID().toString();
        jdbc.update("insert into mentor_users(keycloak_id,email,full_name,career,created_at) values(?,?,'Ana Tutor','Sistemas',now())",
                id, id + "@uce.edu.ec");
        String path = "/api/v1/users/" + id + "/public-profile";

        assertEquals(401, get(path, null).statusCode());

        var student = get(path, tokens.token("STUDENT"));
        assertEquals(200, student.statusCode());
        assertFalse(student.body().contains("@uce.edu.ec"));
        assertEquals("Ana Tutor", mapper.readTree(student.body()).get("fullName").asString());
        assertFalse(mapper.readTree(student.body()).get("isTutor").asBoolean());

        jdbc.update("""
                insert into mentor_services(id,tutor_keycloak_id,title,subject,description,modality,duration_minutes,created_at,updated_at)
                values(?,?,'Calculus tutoring','Calculus','Practice session for students.','VIRTUAL',60,now(),now())
                """, UUID.randomUUID(), id);
        assertTrue(mapper.readTree(get(path, tokens.token("STUDENT")).body()).get("isTutor").asBoolean());

        var unknown = get("/api/v1/users/" + UUID.randomUUID() + "/public-profile", tokens.token("STUDENT"));
        assertEquals(404, unknown.statusCode());
        assertEquals("NOT_FOUND", mapper.readTree(unknown.body()).get("code").asString());
    }

    private URI uri() { return uri("/api/v1/users/me"); }

    private URI uri(String path) {
        return URI.create("http://127.0.0.1:" + environment.getRequiredProperty("local.server.port") + path);
    }

    private HttpResponse<String> get(String token) throws Exception { return get("/api/v1/users/me", token); }

    private HttpResponse<String> get(String path, String token) throws Exception {
        var request = HttpRequest.newBuilder(uri(path));
        if (token != null) request.header("Authorization", "Bearer " + token);
        return client.send(request.GET().build(), HttpResponse.BodyHandlers.ofString());
    }
}
