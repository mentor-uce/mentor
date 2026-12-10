package com.mentor.users.presentation;

import com.mentor.users.application.ActivateTutorRoleUseCase;
import com.mentor.users.application.UserProfileRepository;
import com.mentor.users.domain.StudentProfile;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.oauth2.jwt.Jwt;

import static org.junit.jupiter.api.Assertions.*;

class UserProfileControllerTests {
    private final UserProfileController controller = new UserProfileController(
            Mockito.mock(UserProfileRepository.class),
            Mockito.mock(ActivateTutorRoleUseCase.class));

    @Test void projectsVerifiedClaimsAndOnlyKnownGrantedRoles() {
        var jwt = jwt(Map.of("name", "Local Student", "email", "student@example.invalid",
                "email_verified", true, "career", "Engineering", "private_claim", "never-public"));
        var authentication = new TestingAuthenticationToken("student", null,
                "ROLE_TUTOR", "ROLE_STUDENT", "ROLE_TUTOR", "ROLE_unknown");
        var profile = controller.me(jwt, authentication);
        assertEquals("student-id", profile.id());
        assertEquals("Local Student", profile.fullName());
        assertEquals("student@example.invalid", profile.email());
        assertEquals("Engineering", profile.career());
        assertTrue(profile.emailVerified());
        assertEquals(List.of("STUDENT", "TUTOR"), profile.roles());
    }

    @Test void missingClaimsDoNotInventAProfileOrGrantStudentRole() {
        var profile = controller.me(jwt(Map.of()), new TestingAuthenticationToken("student", null));
        assertNull(profile.email());
        assertNull(profile.fullName());
        assertNull(profile.career());
        assertFalse(profile.emailVerified());
        assertEquals(List.of(), profile.roles());
    }

    @Test void storedProfileSuppliesCareerWithoutTrustingItForRolesOrVerification() {
        var repository = Mockito.mock(UserProfileRepository.class);
        Mockito.when(repository.findByKeycloakId("student-id")).thenReturn(Optional.of(
                new StudentProfile("student-id", "student@uce.edu.ec", "Stored Student", "Engineering", Instant.now())));
        var profile = new UserProfileController(repository, Mockito.mock(ActivateTutorRoleUseCase.class))
                .me(jwt(Map.of()), new TestingAuthenticationToken("student", null, "ROLE_STUDENT"));
        assertEquals("Engineering", profile.career());
        assertEquals("Stored Student", profile.fullName());
        assertEquals("student@uce.edu.ec", profile.email());
        assertFalse(profile.emailVerified());
        assertEquals(List.of("STUDENT"), profile.roles());
    }

    @Test void structuredClaimsAndStringVerificationAreNeverTrusted() {
        var jwt = jwt(Map.of("name", Map.of("secret", "never-public"), "email", List.of("private"),
                "career", 42, "email_verified", "true", "preferred_username", "student.local"));
        var profile = controller.me(jwt, new TestingAuthenticationToken("student", null, "ROLE_STUDENT"));
        assertEquals("student.local", profile.fullName());
        assertNull(profile.email());
        assertNull(profile.career());
        assertFalse(profile.emailVerified());
    }

    private Jwt jwt(Map<String, Object> claims) {
        return Jwt.withTokenValue("test-only").header("alg", "RS256").subject("student-id")
                .claims(values -> values.putAll(claims)).build();
    }
}