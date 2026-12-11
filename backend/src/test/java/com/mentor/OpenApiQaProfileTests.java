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
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** MEN-160: in the qa profile the documentation is public, read-only and shows the public API URL. */
@ActiveProfiles("qa")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "mentor.openapi.server-url=https://qa-api.example.test")
@Import({PostgreSqlTestConfiguration.class, MongoDbTestConfiguration.class, RedisTestConfiguration.class, JwtTestConfiguration.class})
class OpenApiQaProfileTests {
    private final HttpClient client = HttpClient.newHttpClient();
    @Autowired Environment environment;

    @Test void apiDocsAreReadableWithoutToken() throws Exception {
        var response = send("/v3/api-docs", "GET");
        assertEquals(200, response.statusCode());
        assertTrue(response.body().contains("\"Mentor API\""));
    }

    @Test void swaggerUiIsReadableWithoutToken() throws Exception {
        assertEquals(200, send("/swagger-ui/index.html", "GET").statusCode());
    }

    @Test void serversComeFromTheConfiguredPublicUrl() throws Exception {
        var response = send("/v3/api-docs", "GET");
        assertTrue(response.body().contains("https://qa-api.example.test"));
    }

    @Test void tryItOutIsDisabled() {
        assertTrue(environment.containsProperty("springdoc.swagger-ui.supportedSubmitMethods"));
        assertEquals("", environment.getProperty("springdoc.swagger-ui.supportedSubmitMethods"));
    }

    @Test void onlyGetIsPublicOnTheDocumentationPaths() throws Exception {
        assertEquals(401, send("/v3/api-docs", "POST").statusCode());
    }

    @Test void protectedEndpointsStillRequireAToken() throws Exception {
        assertEquals(401, send("/api/v1/test/secured", "GET").statusCode());
    }

    private HttpResponse<String> send(String path, String method) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:"
                + environment.getRequiredProperty("local.server.port") + path))
                .method(method, HttpRequest.BodyPublishers.noBody()).build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }
}
