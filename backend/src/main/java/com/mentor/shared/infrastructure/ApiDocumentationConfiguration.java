package com.mentor.shared.infrastructure;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import java.util.List;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springdoc.core.utils.SpringDocAnnotationsUtils;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
public class ApiDocumentationConfiguration {
    @Bean
    public OpenAPI mentorOpenApi(@Value("${mentor.openapi.server-url:}") String serverUrl) {
        var openApi = new OpenAPI()
                .components(new Components().addSecuritySchemes("bearerAuth", new SecurityScheme()
                        .type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")))
                .info(new Info().title("Mentor API").version("v1")
                        .description("Peer tutoring API for Universidad Central del Ecuador."));
        if (!serverUrl.isBlank()) {
            openApi.servers(List.of(new Server().url(serverUrl.trim())));
        }
        return openApi;
    }

    /** Documents 4xx and 5xx responses with the error body of contract 04.05 instead of the success DTO (MEN-237). */
    @Bean
    public OpenApiCustomizer errorResponsesCustomizer() {
        return openApi -> {
            var problem = SpringDocAnnotationsUtils.extractSchema(
                    openApi.getComponents(), ApiProblem.class, null, null, openApi.getSpecVersion());
            openApi.getPaths().forEach((path, item) -> {
                // Registration endpoints keep their own error body.
                if (path.startsWith("/api/v1/auth/")) {
                    return;
                }
                item.readOperations().forEach(operation -> operation.getResponses().forEach((status, response) -> {
                    if (status.startsWith("4") || status.startsWith("5")) {
                        response.setContent(new Content().addMediaType(
                                "application/problem+json", new MediaType().schema(problem)));
                    }
                }));
            });
        };
    }

    public record ApiProblem(
            String type,
            String title,
            int status,
            String detail,
            String instance,
            String code,
            List<FieldError> fieldErrors
    ) { }

    public record FieldError(String field, String code, String message) { }
}