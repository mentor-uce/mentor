package com.mentor.users.infrastructure;

import com.mentor.users.application.SeedUserPolicy;
import java.util.Arrays;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;

@Configuration
public class SeedUserConfiguration {

    private static final String DEFAULT_SEED_EMAILS =
            "student@example.invalid,tutor@example.invalid,tutor.e2e@example.invalid,admin@example.invalid";

    /**
     * Seed users are enabled only in the {@code local} and {@code qa} profiles, or when
     * {@code mentor.seed-users.enabled=true} is set explicitly. They are always off by default.
     */
    @Bean
    SeedUserPolicy seedUserPolicy(Environment environment) {
        boolean enabled = environment.acceptsProfiles(Profiles.of("local", "qa"))
                || environment.getProperty("mentor.seed-users.enabled", Boolean.class, false);
        Set<String> emails = Arrays.stream(
                        environment.getProperty("mentor.seed-users.emails", DEFAULT_SEED_EMAILS).split(","))
                .collect(Collectors.toUnmodifiableSet());
        return new SeedUserPolicy(enabled, emails);
    }
}
