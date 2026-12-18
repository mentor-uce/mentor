package com.mentor.shared.infrastructure;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "mentor.services")
public record PublicSettingsProperties(
        int maxHourlyPriceCents,
        boolean paidBookingsEnabled
) {
    public PublicSettingsProperties {
        if (maxHourlyPriceCents < 0) {
            throw new IllegalArgumentException("maxHourlyPriceCents must be non-negative");
        }
    }
}