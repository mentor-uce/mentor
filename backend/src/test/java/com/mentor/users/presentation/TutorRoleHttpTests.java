package com.mentor.users.presentation;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.mentor.auth.application.IdentityProvisioning;
import com.mentor.users.application.ActivateTutorRoleUseCase;
import com.mentor.users.application.UserProfileRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

class TutorRoleHttpTests {

    private UserProfileRepository profiles;
    private IdentityProvisioning identityProvisioning;
    private MockMvc mockMvc;

    @RestControllerAdvice
    static class TestProblemDetailAdvice {
        @ExceptionHandler(ErrorResponseException.class)
        ResponseEntity<ProblemDetail> handleErrorResponse(ErrorResponseException ex) {
            return ResponseEntity.status(ex.getStatusCode())
                    .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                    .body(ex.getBody());
        }
    }

    @BeforeEach
    void setUp() {
        profiles = mock(UserProfileRepository.class);
        identityProvisioning = mock(IdentityProvisioning.class);
        var useCase = new ActivateTutorRoleUseCase(identityProvisioning);
        var controller = new UserProfileController(profiles, useCase);

        HandlerMethodArgumentResolver principalResolver = new HandlerMethodArgumentResolver() {
            @Override
            public boolean supportsParameter(MethodParameter parameter) {
                return parameter.hasParameterAnnotation(AuthenticationPrincipal.class);
            }

            @Override
            public Object resolveArgument(
                    MethodParameter parameter,
                    ModelAndViewContainer mavContainer,
                    NativeWebRequest webRequest,
                    WebDataBinderFactory binderFactory
            ) {
                var auth = SecurityContextHolder.getContext().getAuthentication();
                if (auth != null && auth.getPrincipal() instanceof Jwt jwt) {
                    return jwt;
                }
                return null;
            }
        };

        OncePerRequestFilter requireAuthFilter = new OncePerRequestFilter() {
            @Override
            protected void doFilterInternal(
                    HttpServletRequest request,
                    HttpServletResponse response,
                    FilterChain filterChain
            ) throws ServletException, IOException {
                if (SecurityContextHolder.getContext().getAuthentication() == null) {
                    response.sendError(HttpServletResponse.SC_UNAUTHORIZED);
                    return;
                }
                filterChain.doFilter(request, response);
            }
        };

        mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new TestProblemDetailAdvice())
                .setCustomArgumentResolvers(principalResolver)
                .addFilter(requireAuthFilter)
                .build();
    }

    @Test
    void postTutorRoleReturns401WhenUnauthenticated() throws Exception {
        SecurityContextHolder.clearContext();

        mockMvc.perform(post("/api/v1/users/me/tutor-role"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void postTutorRoleReturns403BodyWhenEmailNotVerified() throws Exception {
        Jwt jwt = Jwt.withTokenValue("token")
                .header("alg", "RS256")
                .subject("user-1")
                .claim("email", "ana@uce.edu.ec")
                .claim("email_verified", false)
                .build();

        var auth = new UsernamePasswordAuthenticationToken(
                jwt,
                "token",
                List.of(new SimpleGrantedAuthority("ROLE_STUDENT"))
        );
        SecurityContextHolder.getContext().setAuthentication(auth);

        try {
            mockMvc.perform(post("/api/v1/users/me/tutor-role").principal(auth))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.status").value(403))
                    .andExpect(jsonPath("$.code").value("ACCOUNT_NOT_VERIFIED"));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void postTutorRoleReturns503BodyWhenKeycloakFails() throws Exception {
        when(profiles.findByKeycloakId("user-1")).thenReturn(Optional.empty());
        doThrow(new RuntimeException("Keycloak down")).when(identityProvisioning).assignTutorRole("user-1");

        Jwt jwt = Jwt.withTokenValue("token")
                .header("alg", "RS256")
                .subject("user-1")
                .claim("email", "luis@uce.edu.ec")
                .claim("email_verified", true)
                .build();

        var auth = new UsernamePasswordAuthenticationToken(
                jwt,
                "token",
                List.of(new SimpleGrantedAuthority("ROLE_STUDENT"))
        );
        SecurityContextHolder.getContext().setAuthentication(auth);

        try {
            mockMvc.perform(post("/api/v1/users/me/tutor-role").principal(auth))
                    .andExpect(status().isServiceUnavailable())
                    .andExpect(jsonPath("$.status").value(503))
                    .andExpect(jsonPath("$.code").value("KEYCLOAK_UNAVAILABLE"));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }
}