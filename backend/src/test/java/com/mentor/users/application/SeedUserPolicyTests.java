package com.mentor.users.application;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Set;
import org.junit.jupiter.api.Test;

class SeedUserPolicyTests {

    private static final Set<String> SEEDS = Set.of("student@example.invalid", "tutor@example.invalid");

    @Test
    void disabledPolicyRejectsEverySeedAddress() {
        SeedUserPolicy policy = SeedUserPolicy.disabled();
        assertFalse(policy.allows("student@example.invalid"));
        assertTrue(policy.isSeedAddress("student@example.invalid"));
    }

    @Test
    void enabledPolicyOnlyAllowsTheListedSeedAccounts() {
        SeedUserPolicy policy = new SeedUserPolicy(true, SEEDS);
        assertTrue(policy.allows("student@example.invalid"));
        assertTrue(policy.allows(" Tutor@Example.Invalid "));
        assertFalse(policy.allows("someone.else@example.invalid"));
    }

    @Test
    void disabledPolicyRejectsListedAddressesToo() {
        SeedUserPolicy policy = new SeedUserPolicy(false, SEEDS);
        assertFalse(policy.allows("student@example.invalid"));
    }

    @Test
    void nonSeedAddressesAreNeverTreatedAsSeedUsers() {
        SeedUserPolicy policy = new SeedUserPolicy(true, SEEDS);
        assertFalse(policy.isSeedAddress("ana@uce.edu.ec"));
        assertFalse(policy.isSeedAddress(null));
        assertFalse(policy.allows("ana@uce.edu.ec"));
        assertFalse(policy.allows(null));
        assertFalse(policy.isSeedAddress("student@example.invalid.attacker.com"));
    }
}
