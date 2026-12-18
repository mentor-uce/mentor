package com.mentor;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.core.env.Environment;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** MEN-160: without the qa or local profile (production) the documentation requires authentication. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({PostgreSqlTestConfiguration.class, MongoDbTestConfiguration.class, RedisTestConfiguration.class, JwtTestConfiguration.class})
class OpenApiDefaultProfileTests {
    private final HttpClient client = HttpClient.newHttpClient();
    @Autowired Environment environment;

    @Test void apiDocsRequireAToken() throws Exception {
        assertEquals(401, get("/v3/api-docs").statusCode());
        assertEquals(401, get("/v3/api-docs.yaml").statusCode());
    }

    @Test void swaggerUiRequiresAToken() throws Exception {
        assertEquals(401, get("/swagger-ui/index.html").statusCode());
    }

    @Test void healthAndHelloStayPublic() throws Exception {
        assertEquals(200, get("/api/v1/hello").statusCode());
        assertEquals(200, get("/actuator/health").statusCode());
    }

    private HttpResponse<String> get(String path) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:"
                + environment.getRequiredProperty("local.server.port") + path)).GET().build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }
}
