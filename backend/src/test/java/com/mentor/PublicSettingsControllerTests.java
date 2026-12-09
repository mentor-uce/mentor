package com.mentor;

import static org.junit.jupiter.api.Assertions.*;

import com.mentor.shared.infrastructure.PublicSettingsProperties;
import com.mentor.shared.presentation.PublicSettingsController;

import org.junit.jupiter.api.Test;

class PublicSettingsControllerTests {

    @Test
    void returnsConfiguredMaxHourlyPriceAndPaidBookingsFlag() {
        var controller = new PublicSettingsController(new PublicSettingsProperties(0, false));
        var response = controller.getPublicSettings();

        assertEquals(0, response.maxHourlyPriceCents());
        assertFalse(response.paidBookingsEnabled());
    }

    @Test
    void returnsPositiveLimitWhenConfigured() {
        var controller = new PublicSettingsController(new PublicSettingsProperties(2500, true));
        var response = controller.getPublicSettings();

        assertEquals(2500, response.maxHourlyPriceCents());
        assertTrue(response.paidBookingsEnabled());
    }
}