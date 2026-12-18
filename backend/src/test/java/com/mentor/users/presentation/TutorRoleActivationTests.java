package com.mentor.users.presentation;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.mentor.auth.application.IdentityProvisioning;
import com.mentor.users.application.ActivateTutorRoleUseCase;
import com.mentor.users.application.SeedUserPolicy;
import com.mentor.users.application.UserProfileRepository;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.ErrorResponseException;

class TutorRoleActivationTests {

    private final UserProfileRepository profiles = mock(UserProfileRepository.class);
    private final IdentityProvisioning identityProvisioning = mock(IdentityProvisioning.class);
    private final ActivateTutorRoleUseCase useCase = new ActivateTutorRoleUseCase(identityProvisioning);
    private final UserProfileController controller = new UserProfileController(profiles, useCase, SeedUserPolicy.disabled());

    @Test
    void rejectsUnverifiedAccountWith403() {
        var token = jwt(Map.of("email", "ana@uce.edu.ec", "email_verified", false));
        var auth = new TestingAuthenticationToken("student", null, "ROLE_STUDENT");

        ErrorResponseException ex = assertThrows(ErrorResponseException.class,
                () -> controller.activateTutorRole(token, auth));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        assertEquals("ACCOUNT_NOT_VERIFIED", ex.getBody().getProperties().get("code"));
        verify(identityProvisioning, never()).assignTutorRole("user-1");
    }

    @Test
    void returns503WhenKeycloakFails() {
        doThrow(new RuntimeException("Keycloak timeout"))
                .when(identityProvisioning).assignTutorRole("user-1");

        var token = jwt(Map.of("email", "carlos@uce.edu.ec", "name", "Carlos Ruiz", "email_verified", true));
        var auth = new TestingAuthenticationToken("student", null, "ROLE_STUDENT");

        ErrorResponseException ex = assertThrows(ErrorResponseException.class,
                () -> controller.activateTutorRole(token, auth));

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, ex.getStatusCode());
        assertEquals("KEYCLOAK_UNAVAILABLE", ex.getBody().getProperties().get("code"));
        verify(identityProvisioning, times(1)).assignTutorRole("user-1");
        verify(profiles, never()).findByKeycloakId("user-1");
    }

    @Test
    void activatesTutorRoleAndKeepsStudentRole() {
        when(profiles.findByKeycloakId("user-1")).thenReturn(Optional.empty());
        when(identityProvisioning.assignTutorRole("user-1")).thenReturn(true);

        var token = jwt(Map.of("email", "luis@uce.edu.ec", "name", "Luis Mora", "email_verified", true));
        var auth = new TestingAuthenticationToken("student", null, "ROLE_STUDENT");

        var response = controller.activateTutorRole(token, auth);

        assertTrue(response.tokenRefreshRequired());
        assertEquals("Tutor mode activated successfully", response.message());
        assertEquals("user-1", response.user().id());
        assertEquals(List.of("STUDENT", "TUTOR"), response.user().roles());
        verify(identityProvisioning, times(1)).assignTutorRole("user-1");
    }

    @Test
    void repeatedActivationIsIdempotent() {
        when(profiles.findByKeycloakId("user-1")).thenReturn(Optional.empty());

        var token = jwt(Map.of("email", "sara@uce.edu.ec", "email_verified", true));
        var auth = new TestingAuthenticationToken("student", null, "ROLE_STUDENT", "ROLE_TUTOR");

        var response = controller.activateTutorRole(token, auth);

        assertFalse(response.tokenRefreshRequired());
        assertEquals("Tutor mode is already active", response.message());
        assertEquals(List.of("STUDENT", "TUTOR"), response.user().roles());
        verify(identityProvisioning, never()).assignTutorRole("user-1");
    }

    @Test
    void getMeReturnsBothRolesAfterTokenRefresh() {
        when(profiles.findByKeycloakId("user-1")).thenReturn(Optional.empty());

        var token = jwt(Map.of("email", "luis@uce.edu.ec", "email_verified", true));
        var auth = new TestingAuthenticationToken("student", null, "ROLE_STUDENT", "ROLE_TUTOR");

        var profile = controller.me(token, auth);

        assertEquals(List.of("STUDENT", "TUTOR"), profile.roles());
    }

    @Test
    void requiresTokenRefreshWhenAlreadyTutorInKeycloakButMissingInToken() {
    when(profiles.findByKeycloakId("user-1")).thenReturn(Optional.empty());
    when(identityProvisioning.assignTutorRole("user-1")).thenReturn(false);

    var token = jwt(Map.of("email", "luis@uce.edu.ec", "name", "Luis Mora", "email_verified", true));
    var auth = new TestingAuthenticationToken("student", null, "ROLE_STUDENT");

    var response = controller.activateTutorRole(token, auth);

    assertTrue(response.tokenRefreshRequired());
    assertEquals(List.of("STUDENT", "TUTOR"), response.user().roles());
    verify(identityProvisioning, times(1)).assignTutorRole("user-1");
    }

    private Jwt jwt(Map<String, Object> claims) {
        return Jwt.withTokenValue("test-only")
                .header("alg", "RS256")
                .subject("user-1")
                .claims(values -> values.putAll(claims))
                .build();
    }
}