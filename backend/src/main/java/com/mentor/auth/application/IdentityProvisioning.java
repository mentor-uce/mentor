package com.mentor.auth.application;

/** Outbound port; only newly created identities may be compensated on failure. */
public interface IdentityProvisioning {
    String createStudent(RegistrationCommand command);
    void deleteCreatedStudent(String id);
    boolean sendVerification(String id);
    /** True when the deployment requires the verification email (KEYCLOAK_SEND_VERIFICATION_EMAIL=true). */
    default boolean verificationEmailRequired() { return false; }
    boolean assignTutorRole(String keycloakUserId);
}
