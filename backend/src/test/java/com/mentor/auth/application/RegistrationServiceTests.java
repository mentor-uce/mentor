package com.mentor.auth.application;

import com.mentor.users.application.UserProfileRepository;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.dao.DuplicateKeyException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class RegistrationServiceTests {
    private final IdentityProvisioning identity=mock(IdentityProvisioning.class);
    private final UserProfileRepository profiles=mock(UserProfileRepository.class);
    private final RegistrationService service=new RegistrationService(identity,profiles);
    private final RegistrationCommand command=RegistrationCommand.validate("Local Student","student@uce.edu.ec","Engineering","test-password");

    @Test void databaseFailureDeletesOnlyTheNewIdentityAndReturnsAnUnavailableResponse() {
        when(identity.createStudent(command)).thenReturn("created-subject");
        doThrow(new DataAccessResourceFailureException("internal database details")).when(profiles).save(any());
        var failure=assertThrows(RegistrationFailure.class,()->service.register(command));
        assertEquals(503,failure.status());
        verify(identity).deleteCreatedStudent("created-subject");
        verify(identity,never()).sendVerification(any());
        assertFalse(failure.getMessage().contains("internal database"));
    }

    @Test void concurrentDuplicateCompensatesWithoutTouchingTheExistingProfile() {
        when(identity.createStudent(command)).thenReturn("new-subject");
        doThrow(new DuplicateKeyException("duplicate")).when(profiles).save(any());
        assertEquals(409,assertThrows(RegistrationFailure.class,()->service.register(command)).status());
        verify(identity).deleteCreatedStudent("new-subject");
    }

    @Test void existingEmailDoesNotCreateOrDeleteAnyIdentity() {
        when(profiles.emailExists(command.email())).thenReturn(true);
        assertEquals(409,assertThrows(RegistrationFailure.class,()->service.register(command)).status());
        verifyNoInteractions(identity);
    }

    @Test void unavailableEmailDeliveryDoesNotClaimThatAnEmailWasSentOrDeleteTheAccount() {
        when(identity.createStudent(command)).thenReturn("created-subject");
        when(identity.sendVerification("created-subject")).thenThrow(new IllegalStateException("mail unavailable"));
        var result=service.register(command);
        assertFalse(result.verificationEmailSent());
        verify(profiles).save(argThat(profile->profile.keycloakId().equals("created-subject") && profile.career().equals("Engineering")));
        verify(identity,never()).deleteCreatedStudent(any());
    }

    @Test void commandDiagnosticsNeverContainThePassword() {
        assertFalse(command.toString().contains("test-password"));
    }
}
