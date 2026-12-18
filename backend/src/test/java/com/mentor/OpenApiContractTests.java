package com.mentor;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.json.JsonParserFactory;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.core.env.Environment;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * MEN-179: spec-driven check. The OpenAPI document exported by the running application must match the
 * committed contract snapshot, so an endpoint, field or status code cannot change without the contract
 * being updated in the same pull request.
 *
 * <p>To accept an intentional change, regenerate the snapshot and commit it:
 * {@code mvn test -Dtest=OpenApiContractTests -Dopenapi.update=true}
 */
@ActiveProfiles("qa")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({PostgreSqlTestConfiguration.class, MongoDbTestConfiguration.class, RedisTestConfiguration.class, JwtTestConfiguration.class})
class OpenApiContractTests {
    /** Committed contract. Maven runs the tests from the backend directory. */
    private static final Path SNAPSHOT = Path.of("src/test/resources/openapi/openapi-contract.json");
    /** What the application exported in this run; CI uploads it when the check fails. */
    private static final Path ACTUAL = Path.of("target/openapi-actual.json");

    private final HttpClient client = HttpClient.newHttpClient();
    @Autowired Environment environment;

    @Test void exportedOpenApiMatchesTheCommittedContract() throws Exception {
        var actual = exportCanonicalOpenApi();
        Files.createDirectories(ACTUAL.getParent());
        Files.writeString(ACTUAL, actual, StandardCharsets.UTF_8);

        if (Boolean.getBoolean("openapi.update")) {
            Files.createDirectories(SNAPSHOT.getParent());
            Files.writeString(SNAPSHOT, actual, StandardCharsets.UTF_8);
            return;
        }

        assertTrue(Files.exists(SNAPSHOT), "The OpenAPI contract snapshot " + SNAPSHOT
                + " does not exist. Generate it with: mvn test -Dtest=OpenApiContractTests -Dopenapi.update=true");
        var expected = Files.readString(SNAPSHOT, StandardCharsets.UTF_8).replace("\r\n", "\n");
        assertEquals(expected, actual, () -> "The exported OpenAPI differs from the committed contract ("
                + firstDifference(expected, actual) + "). If the change is intentional, regenerate the snapshot with: "
                + "mvn test -Dtest=OpenApiContractTests -Dopenapi.update=true and commit " + SNAPSHOT);
    }

    private String exportCanonicalOpenApi() throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:"
                + environment.getRequiredProperty("local.server.port") + "/v3/api-docs")).GET().build();
        var response = client.send(request, java.net.http.HttpResponse.BodyHandlers.ofString());
        assertEquals(200, response.statusCode());
        var document = new TreeMap<String, Object>(JsonParserFactory.getJsonParser().parseMap(response.body()));
        // The server URL depends on where the test runs (random port, qa public URL), not on the contract.
        document.remove("servers");
        var out = new StringBuilder();
        render(document, 0, out);
        return out.append('\n').toString();
    }

    /** Stable JSON: object keys and array items are sorted so reflection or hash ordering cannot cause false failures. */
    @SuppressWarnings("unchecked")
    private static void render(Object value, int depth, StringBuilder out) {
        if (value instanceof Map<?, ?> map) {
            if (map.isEmpty()) {
                out.append("{}");
                return;
            }
            out.append("{\n");
            var keys = new ArrayList<>(new TreeMap<String, Object>((Map<String, Object>) map).keySet());
            for (int i = 0; i < keys.size(); i++) {
                indent(depth + 1, out);
                quote(keys.get(i), out);
                out.append(": ");
                render(((Map<String, Object>) map).get(keys.get(i)), depth + 1, out);
                out.append(i < keys.size() - 1 ? ",\n" : "\n");
            }
            indent(depth, out);
            out.append('}');
        } else if (value instanceof List<?> list) {
            if (list.isEmpty()) {
                out.append("[]");
                return;
            }
            var items = new ArrayList<String>();
            for (Object item : list) {
                var rendered = new StringBuilder();
                render(item, depth + 1, rendered);
                items.add(rendered.toString());
            }
            Collections.sort(items);
            out.append("[\n");
            for (int i = 0; i < items.size(); i++) {
                indent(depth + 1, out);
                out.append(items.get(i)).append(i < items.size() - 1 ? ",\n" : "\n");
            }
            indent(depth, out);
            out.append(']');
        } else if (value instanceof CharSequence text) {
            quote(text.toString(), out);
        } else {
            out.append(value);
        }
    }

    private static void indent(int depth, StringBuilder out) {
        out.append("  ".repeat(depth));
    }

    private static void quote(String text, StringBuilder out) {
        out.append('"');
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            switch (c) {
                case '"' -> out.append("\\\"");
                case '\\' -> out.append("\\\\");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\t' -> out.append("\\t");
                default -> {
                    if (c < 0x20) {
                        out.append(String.format("\\u%04x", (int) c));
                    } else {
                        out.append(c);
                    }
                }
            }
        }
        out.append('"');
    }

    private static String firstDifference(String expected, String actual) {
        var left = expected.split("\n", -1);
        var right = actual.split("\n", -1);
        for (int i = 0; i < Math.max(left.length, right.length); i++) {
            var a = i < left.length ? left[i] : "<end of file>";
            var b = i < right.length ? right[i] : "<end of file>";
            if (!a.equals(b)) {
                return "line " + (i + 1) + ": committed [" + a.strip() + "] vs exported [" + b.strip() + "]";
            }
        }
        return "no line difference";
    }
}
