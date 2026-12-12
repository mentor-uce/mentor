package com.mentor.users.application;

import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Decides whether a synthetic {@code @example.invalid} address may be used as a seed user.
 * Seed users only exist in local and QA environments; everywhere else these addresses are refused.
 */
public final class SeedUserPolicy {

    public static final String SEED_DOMAIN = "@example.invalid";

    private final boolean enabled;
    private final Set<String> allowedEmails;

    public SeedUserPolicy(boolean enabled, Set<String> allowedEmails) {
        this.enabled = enabled;
        this.allowedEmails = allowedEmails.stream()
                .map(email -> email.trim().toLowerCase(Locale.ROOT))
                .filter(email -> !email.isEmpty())
                .collect(Collectors.toUnmodifiableSet());
    }

    /** A policy that rejects every seed address (production default). */
    public static SeedUserPolicy disabled() {
        return new SeedUserPolicy(false, Set.of());
    }

    /** True when the address uses the synthetic seed domain, whether or not it is allowed. */
    public boolean isSeedAddress(String email) {
        return email != null && email.trim().toLowerCase(Locale.ROOT).endsWith(SEED_DOMAIN);
    }

    /** True only when seed users are enabled and the address is one of the known seed accounts. */
    public boolean allows(String email) {
        return enabled
                && isSeedAddress(email)
                && allowedEmails.contains(email.trim().toLowerCase(Locale.ROOT));
    }
}
