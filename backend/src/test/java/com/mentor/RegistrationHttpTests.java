package com.mentor;

import com.mentor.auth.application.IdentityProvisioning;
import com.mentor.auth.application.RegistrationCommand;
import java.net.URI;
import java.net.http.*;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.*;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.ObjectMapper;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({PostgreSqlTestConfiguration.class, MongoDbTestConfiguration.class, RedisTestConfiguration.class,
        JwtTestConfiguration.class, RegistrationHttpTests.IdentityFixture.class})
class RegistrationHttpTests {
    @Autowired Environment environment;
    @Autowired JdbcTemplate database;
    @Autowired org.springframework.data.redis.core.StringRedisTemplate redis;
    private final HttpClient http=HttpClient.newHttpClient();
    private final ObjectMapper json=new ObjectMapper();

    @Test void anonymousSignupPersistsTheProfileWithoutSavingOrReturningThePassword() throws Exception {
        String email="student-"+UUID.randomUUID()+"@uce.edu.ec";
        var response=register("{\"fullName\":\"Local Student\",\"career\":\"Engineering\",\"email\":\" "+email.toUpperCase()+" \",\"password\":\"test-only-password\",\"role\":\"ADMIN\"}");
        assertEquals(201,response.statusCode());
        var body=json.readTree(response.body());
        assertEquals(email,body.get("email").asString());
        assertFalse(response.body().contains("test-only-password"));
        assertFalse(body.get("verificationEmailSent").asBoolean());
        var row=database.queryForMap("select keycloak_id,full_name,career from mentor_users where email=?",email);
        assertEquals(body.get("id").asString(),row.get("keycloak_id"));
        assertEquals("Local Student",row.get("full_name"));
        assertEquals("Engineering",row.get("career"));
        assertEquals(409,register("{\"fullName\":\"Other Student\",\"career\":\"Engineering\",\"email\":\""+email+"\",\"password\":\"test-only-password\"}").statusCode());
        assertEquals(1,database.queryForObject("select count(*) from mentor_users where email=?",Integer.class,email));
    }

    @Test void invalidInstitutionalAddressAndShortPasswordAreRejectedBeforeProvisioning() throws Exception {
        var response=register("{\"fullName\":\"Local Student\",\"career\":\"Engineering\",\"email\":\"student@uce.edu.ec.evil.test\",\"password\":\"short\"}");
        assertEquals(400,response.statusCode());
        var errors=json.readTree(response.body()).get("errors");
        assertTrue(errors.has("email"));
        assertTrue(errors.has("password"));
        assertFalse(response.body().contains("short"));
        assertEquals(400,register("{}").statusCode());
    }

    @Test void resendVerificationAnswers204ForAnyInstitutionalEmailAndLimitsRepeatedRequests() throws Exception {
        String body="{\"email\":\"unknown-"+UUID.randomUUID()+"@uce.edu.ec\"}";
        var response=post("resend-verification",body);
        assertEquals(204,response.statusCode());
        assertTrue(response.body().isEmpty());
        var limited=post("resend-verification",body);
        assertEquals(429,limited.statusCode());
        assertEquals("RATE_LIMITED",json.readTree(limited.body()).get("code").asString());
    }

    @Test void resendVerificationRejectsANonInstitutionalEmail() throws Exception {
        var response=post("resend-verification","{\"email\":\"student@gmail.com\"}");
        assertEquals(400,response.statusCode());
        assertTrue(json.readTree(response.body()).get("errors").has("email"));
    }

    private HttpResponse<String> register(String body) throws Exception { return post("register",body); }

    private HttpResponse<String> post(String action,String body) throws Exception {
        var uri=URI.create("http://127.0.0.1:"+environment.getRequiredProperty("local.server.port")+"/api/v1/auth/"+action);
        return http.send(HttpRequest.newBuilder(uri).header("Content-Type","application/json")
            .POST(HttpRequest.BodyPublishers.ofString(body)).build(),HttpResponse.BodyHandlers.ofString());
    }

    @Test void exhaustedAnonymousRegistrationBucketReturns429() throws Exception {
        String key="mentor:signup:"+java.util.HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256")
            .digest("127.0.0.1".getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        redis.opsForValue().set(key,"60",java.time.Duration.ofSeconds(60));
        try { assertEquals(429,register("{}").statusCode()); }
        finally { redis.delete(key); }
    }

    @TestConfiguration(proxyBeanMethods=false)
    static class IdentityFixture {
        @Bean @Primary IdentityProvisioning identityProvisioning() {
            return new IdentityProvisioning() {
                public String createStudent(RegistrationCommand command) { return UUID.randomUUID().toString(); }
                public void deleteCreatedStudent(String id) { }
                public boolean sendVerification(String id) { return false; }
                public void resendVerification(String email) { }
                @Override
                public boolean assignTutorRole(String keycloakUserId) {
                 throw new UnsupportedOperationException("Not used in registration tests");
                }
            };
        }
    }
}
