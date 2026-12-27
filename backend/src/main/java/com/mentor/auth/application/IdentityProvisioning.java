package com.mentor.auth.application;

/** Outbound port; only newly created identities may be compensated on failure. */
public interface IdentityProvisioning {
    String createStudent(RegistrationCommand command);
    void deleteCreatedStudent(String id);
    boolean sendVerification(String id);
    /** Sends a new verification email when the account exists and is still unverified; never reveals which case applied. */
    void resendVerification(String email);
    /** True when the deployment requires the verification email (KEYCLOAK_SEND_VERIFICATION_EMAIL=true). */
    default boolean verificationEmailRequired() { return false; }
    boolean assignTutorRole(String keycloakUserId);
}
