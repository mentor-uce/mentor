package com.mentor.users.presentation;

import com.mentor.users.application.ActivateTutorRoleUseCase;
import com.mentor.users.application.SeedUserPolicy;
import com.mentor.users.application.UserProfileRepository;
import com.mentor.users.domain.StudentProfile;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.oauth2.jwt.Jwt;
import tools.jackson.databind.ObjectMapper;

import static org.junit.jupiter.api.Assertions.*;

class UserProfileControllerTests {
    private final UserProfileController controller = new UserProfileController(
            Mockito.mock(UserProfileRepository.class),
            Mockito.mock(ActivateTutorRoleUseCase.class),
            new SeedUserPolicy(true, Set.of("student@example.invalid")));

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
        var profile = new UserProfileController(repository, Mockito.mock(ActivateTutorRoleUseCase.class), SeedUserPolicy.disabled())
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

    @Test void seedAddressIsRefusedWhenSeedUsersAreDisabled() {
        var repository = Mockito.mock(UserProfileRepository.class);
        var disabled = new UserProfileController(repository, Mockito.mock(ActivateTutorRoleUseCase.class),
                SeedUserPolicy.disabled());
        var jwt = jwt(Map.of("email", "student@example.invalid", "email_verified", true));

        var error = assertThrows(org.springframework.web.ErrorResponseException.class, () -> disabled.updateMe(
                jwt, new TestingAuthenticationToken("student", null, "ROLE_STUDENT"),
                new UserProfileController.UpdateProfileRequest("Local Student", "Sistemas")));

        assertEquals(400, error.getStatusCode().value());
        assertEquals("INVALID_PROFILE", error.getBody().getProperties().get("code"));
        Mockito.verify(repository, Mockito.never()).upsertProfile(Mockito.any());
    }

    @Test void seedAddressOutsideTheAllowListIsRefusedEvenWhenEnabled() {
        var repository = Mockito.mock(UserProfileRepository.class);
        var enabled = new UserProfileController(repository, Mockito.mock(ActivateTutorRoleUseCase.class),
                new SeedUserPolicy(true, Set.of("student@example.invalid")));
        var jwt = jwt(Map.of("email", "attacker@example.invalid", "email_verified", true));

        var error = assertThrows(org.springframework.web.ErrorResponseException.class, () -> enabled.updateMe(
                jwt, new TestingAuthenticationToken("student", null, "ROLE_STUDENT"),
                new UserProfileController.UpdateProfileRequest("Local Student", "Sistemas")));

        assertEquals(400, error.getStatusCode().value());
        Mockito.verify(repository, Mockito.never()).upsertProfile(Mockito.any());
    }

    @Test void knownSeedAddressIsMappedToAnInstitutionalEmailWhenEnabled() {
        var repository = Mockito.mock(UserProfileRepository.class);
        var enabled = new UserProfileController(repository, Mockito.mock(ActivateTutorRoleUseCase.class),
                new SeedUserPolicy(true, Set.of("student@example.invalid")));
        var jwt = jwt(Map.of("email", "Student@Example.Invalid", "email_verified", true));

        enabled.updateMe(jwt, new TestingAuthenticationToken("student", null, "ROLE_STUDENT"),
                new UserProfileController.UpdateProfileRequest("Local Student", "Sistemas"));

        var saved = org.mockito.ArgumentCaptor.forClass(StudentProfile.class);
        Mockito.verify(repository).upsertProfile(saved.capture());
        assertEquals("student.example.invalid@uce.edu.ec", saved.getValue().email());
    }

    @Test void realInstitutionalEmailsAreNotAffectedByTheSeedPolicy() {
        var repository = Mockito.mock(UserProfileRepository.class);
        var disabled = new UserProfileController(repository, Mockito.mock(ActivateTutorRoleUseCase.class),
                SeedUserPolicy.disabled());
        var jwt = jwt(Map.of("email", "ana@uce.edu.ec", "email_verified", true));

        disabled.updateMe(jwt, new TestingAuthenticationToken("student", null, "ROLE_STUDENT"),
                new UserProfileController.UpdateProfileRequest("Ana Real", "Sistemas"));

        Mockito.verify(repository).upsertProfile(Mockito.any(StudentProfile.class));
    }

    @Test void publicProfileExposesOnlyTheContractFields() {
        var repository = Mockito.mock(UserProfileRepository.class);
        Mockito.when(repository.findByKeycloakId("tutor-id")).thenReturn(Optional.of(
                new StudentProfile("tutor-id", "ana@uce.edu.ec", "Ana Tutor", "Sistemas", Instant.now())));
        Mockito.when(repository.hasPublishedServices("tutor-id")).thenReturn(true);

        var profile = new UserProfileController(repository, Mockito.mock(ActivateTutorRoleUseCase.class),
                SeedUserPolicy.disabled()).publicProfile("tutor-id");

        // Comparing the whole JSON proves that neither the email nor any other field is exposed.
        var mapper = new ObjectMapper();
        assertEquals(
                mapper.readTree("{\"id\":\"tutor-id\",\"fullName\":\"Ana Tutor\",\"career\":\"Sistemas\",\"isTutor\":true}"),
                mapper.readTree(mapper.writeValueAsString(profile)));
    }

    @Test void publicProfileOfAnUnknownUserIsNotFound() {
        var error = assertThrows(org.springframework.web.ErrorResponseException.class,
                () -> controller.publicProfile("unknown-id"));

        assertEquals(404, error.getStatusCode().value());
        assertEquals("NOT_FOUND", error.getBody().getProperties().get("code"));
    }

    private Jwt jwt(Map<String, Object> claims) {
        return Jwt.withTokenValue("test-only").header("alg", "RS256").subject("student-id")
                .claims(values -> values.putAll(claims)).build();
    }
}