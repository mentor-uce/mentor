package com.mentor.users.presentation;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.mentor.auth.application.IdentityProvisioning;
import com.mentor.shared.presentation.GlobalExceptionHandler;
import com.mentor.users.application.ActivateTutorRoleUseCase;
import com.mentor.users.application.SeedUserPolicy;
import com.mentor.users.application.UserProfileRepository;
import com.mentor.users.domain.StudentProfile;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

class TutorRoleHttpTests {

    private UserProfileRepository profiles;
    private IdentityProvisioning identityProvisioning;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        profiles = mock(UserProfileRepository.class);
        identityProvisioning = mock(IdentityProvisioning.class);
        var useCase = new ActivateTutorRoleUseCase(identityProvisioning);
        var controller = new UserProfileController(profiles, useCase, new SeedUserPolicy(true, Set.of("student@example.invalid", "tutor@example.invalid")));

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
                    response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                    response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
                    response.getWriter().write("{\"status\":401,\"code\":\"UNAUTHORIZED\"}");
                    return;
                }
                filterChain.doFilter(request, response);
            }
        };

        mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new GlobalExceptionHandler())
                .setCustomArgumentResolvers(principalResolver)
                .addFilter(requireAuthFilter)
                .build();
    }

    @Test
    void postTutorRoleReturns401WithCodeWhenUnauthenticated() throws Exception {
        SecurityContextHolder.clearContext();

        mockMvc.perform(post("/api/v1/users/me/tutor-role"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    }

    @Test
    void putUsersMeUpdatesTrimmedProfileAndReturns200() throws Exception {
        Instant createdAt = Instant.parse("2026-12-01T10:00:00Z");
        when(profiles.findByKeycloakId("user-1"))
                .thenReturn(Optional.of(new StudentProfile("user-1", "ana@uce.edu.ec", "Ana Old", "Sistemas", createdAt)))
                .thenReturn(Optional.of(new StudentProfile("user-1", "ana@uce.edu.ec", "Ana Nueva", "Ingeniería Civil", createdAt)));

        Jwt jwt = Jwt.withTokenValue("token")
                .header("alg", "RS256")
                .subject("user-1")
                .claim("email", "ana@uce.edu.ec")
                .claim("email_verified", true)
                .build();

        var auth = new UsernamePasswordAuthenticationToken(
                jwt,
                "token",
                List.of(new SimpleGrantedAuthority("ROLE_STUDENT"))
        );
        SecurityContextHolder.getContext().setAuthentication(auth);

        try {
            mockMvc.perform(put("/api/v1/users/me")
                            .principal(auth)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"fullName\":\"  Ana Nueva  \",\"career\":\"  Ingeniería Civil  \"}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.id").value("user-1"))
                    .andExpect(jsonPath("$.fullName").value("Ana Nueva"))
                    .andExpect(jsonPath("$.career").value("Ingeniería Civil"));

            verify(profiles).upsertProfile(new StudentProfile(
                    "user-1", "ana@uce.edu.ec", "Ana Nueva", "Ingeniería Civil", createdAt
            ));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void putUsersMeSupportsRealmSeedUsersWithExampleInvalidEmail() throws Exception {
        when(profiles.findByKeycloakId("tutor-1"))
                .thenReturn(Optional.empty())
                .thenReturn(Optional.of(new StudentProfile(
                        "tutor-1", "tutor.example.invalid@uce.edu.ec", "Local Tutor QA", "Sistemas", Instant.now()
                )));

        Jwt jwt = Jwt.withTokenValue("token")
                .header("alg", "RS256")
                .subject("tutor-1")
                .claim("email", "tutor@example.invalid")
                .claim("email_verified", true)
                .build();

        var auth = new UsernamePasswordAuthenticationToken(
                jwt,
                "token",
                List.of(new SimpleGrantedAuthority("ROLE_TUTOR"))
        );
        SecurityContextHolder.getContext().setAuthentication(auth);

        try {
            mockMvc.perform(put("/api/v1/users/me")
                            .principal(auth)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"fullName\":\"Local Tutor QA\",\"career\":\"Sistemas\"}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.id").value("tutor-1"))
                    .andExpect(jsonPath("$.email").value("tutor@example.invalid"))
                    .andExpect(jsonPath("$.fullName").value("Local Tutor QA"))
                    .andExpect(jsonPath("$.career").value("Sistemas"));

            verify(profiles).upsertProfile(any(StudentProfile.class));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void putUsersMeRefusesToTakeOverAnExistingProfileWhenEmailIsNotVerified() throws Exception {
        when(profiles.findByKeycloakId("attacker-1")).thenReturn(Optional.empty());
        when(profiles.emailExists("victim@uce.edu.ec")).thenReturn(true);

        Jwt jwt = Jwt.withTokenValue("token")
                .header("alg", "RS256")
                .subject("attacker-1")
                .claim("email", "victim@uce.edu.ec")
                .claim("email_verified", false)
                .build();

        var auth = new UsernamePasswordAuthenticationToken(
                jwt, "token", List.of(new SimpleGrantedAuthority("ROLE_STUDENT")));
        SecurityContextHolder.getContext().setAuthentication(auth);

        try {
            mockMvc.perform(put("/api/v1/users/me")
                            .principal(auth)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"fullName\":\"Someone Else\",\"career\":\"Sistemas\"}"))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));

            verify(profiles, never()).upsertProfile(any());
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void putUsersMeTreatsAMissingEmailVerifiedClaimAsNotVerified() throws Exception {
        when(profiles.findByKeycloakId("attacker-1")).thenReturn(Optional.empty());
        when(profiles.emailExists("victim@uce.edu.ec")).thenReturn(true);

        Jwt jwt = Jwt.withTokenValue("token")
                .header("alg", "RS256")
                .subject("attacker-1")
                .claim("email", "victim@uce.edu.ec")
                .build();

        var auth = new UsernamePasswordAuthenticationToken(
                jwt, "token", List.of(new SimpleGrantedAuthority("ROLE_STUDENT")));
        SecurityContextHolder.getContext().setAuthentication(auth);

        try {
            mockMvc.perform(put("/api/v1/users/me")
                            .principal(auth)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"fullName\":\"Someone Else\",\"career\":\"Sistemas\"}"))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));

            verify(profiles, never()).upsertProfile(any());
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void putUsersMeAllowsLinkingAnExistingProfileWhenEmailIsVerified() throws Exception {
        when(profiles.findByKeycloakId("user-2"))
                .thenReturn(Optional.empty())
                .thenReturn(Optional.of(new StudentProfile(
                        "user-2", "ana@uce.edu.ec", "Ana Verificada", "Sistemas", Instant.now())));
        when(profiles.emailExists("ana@uce.edu.ec")).thenReturn(true);

        Jwt jwt = Jwt.withTokenValue("token")
                .header("alg", "RS256")
                .subject("user-2")
                .claim("email", "ana@uce.edu.ec")
                .claim("email_verified", true)
                .build();

        var auth = new UsernamePasswordAuthenticationToken(
                jwt, "token", List.of(new SimpleGrantedAuthority("ROLE_STUDENT")));
        SecurityContextHolder.getContext().setAuthentication(auth);

        try {
            mockMvc.perform(put("/api/v1/users/me")
                            .principal(auth)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"fullName\":\"Ana Verificada\",\"career\":\"Sistemas\"}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.id").value("user-2"));

            verify(profiles).upsertProfile(any(StudentProfile.class));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void putUsersMeAllowsCreatingANewProfileWhenEmailIsNotVerifiedButFree() throws Exception {
        when(profiles.findByKeycloakId("user-3"))
                .thenReturn(Optional.empty())
                .thenReturn(Optional.of(new StudentProfile(
                        "user-3", "nuevo@uce.edu.ec", "Nuevo Usuario", "Sistemas", Instant.now())));
        when(profiles.emailExists("nuevo@uce.edu.ec")).thenReturn(false);

        Jwt jwt = Jwt.withTokenValue("token")
                .header("alg", "RS256")
                .subject("user-3")
                .claim("email", "nuevo@uce.edu.ec")
                .claim("email_verified", false)
                .build();

        var auth = new UsernamePasswordAuthenticationToken(
                jwt, "token", List.of(new SimpleGrantedAuthority("ROLE_STUDENT")));
        SecurityContextHolder.getContext().setAuthentication(auth);

        try {
            mockMvc.perform(put("/api/v1/users/me")
                            .principal(auth)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"fullName\":\"Nuevo Usuario\",\"career\":\"Sistemas\"}"))
                    .andExpect(status().isOk());

            verify(profiles).upsertProfile(any(StudentProfile.class));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void putUsersMeRejectsTrimmedNameShorterThan3CharactersWithValidationError() throws Exception {
        Jwt jwt = Jwt.withTokenValue("token")
                .header("alg", "RS256")
                .subject("user-1")
                .claim("email", "ana@uce.edu.ec")
                .claim("email_verified", true)
                .build();

        var auth = new UsernamePasswordAuthenticationToken(
                jwt,
                "token",
                List.of(new SimpleGrantedAuthority("ROLE_STUDENT"))
        );
        SecurityContextHolder.getContext().setAuthentication(auth);

        try {
            mockMvc.perform(put("/api/v1/users/me")
                            .principal(auth)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"fullName\":\"  ab  \",\"career\":\"Sistemas\"}"))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.status").value(400))
                    .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                    .andExpect(jsonPath("$.fieldErrors[0].field").value("fullName"));

            verify(profiles, never()).upsertProfile(any());
        } finally {
            SecurityContextHolder.clearContext();
        }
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
