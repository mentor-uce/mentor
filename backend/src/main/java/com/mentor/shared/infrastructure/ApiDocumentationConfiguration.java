package com.mentor.shared.infrastructure;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import java.util.List;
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
}