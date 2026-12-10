package com.mentor.auth.application;

/** Outbound port; only newly created identities may be compensated on failure. */
public interface IdentityProvisioning {
    String createStudent(RegistrationCommand command);
    void deleteCreatedStudent(String id);
    boolean sendVerification(String id);
    boolean assignTutorRole(String keycloakUserId);
}
