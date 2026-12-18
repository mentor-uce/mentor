package com.mentor.auth.infrastructure;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** MEN-158: the verification email requirement comes from the KEYCLOAK_SEND_VERIFICATION_EMAIL flag. */
class KeycloakIdentityProvisioningVerificationFlagTests {
    @Test void flagTrueRequiresTheVerificationEmail() {
        assertTrue(new KeycloakIdentityProvisioning("http://keycloak.invalid", "mentor", "client", "secret", true)
                .verificationEmailRequired());
    }

    @Test void flagFalseDoesNotRequireTheVerificationEmailAndSendsNothing() {
        var provisioning = new KeycloakIdentityProvisioning("http://keycloak.invalid", "mentor", "client", "secret", false);
        assertFalse(provisioning.verificationEmailRequired());
        assertFalse(provisioning.sendVerification("any-subject"));
    }
}
