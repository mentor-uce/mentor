package com.mentor.shared.presentation;

import com.mentor.shared.infrastructure.PublicSettingsProperties;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/settings")
@Tag(name = "Public Settings", description = "Public configuration parameters for catalog and service creation")
public class PublicSettingsController {

    private final PublicSettingsProperties settings;

    public PublicSettingsController(PublicSettingsProperties settings) {
        this.settings = settings;
    }

    @GetMapping("/public")
    @Operation(
            summary = "Get public service and booking settings",
            description = "Returns public limits and flags such as maxHourlyPriceCents and paidBookingsEnabled."
    )
    @ApiResponse(
            responseCode = "200",
            description = "Public settings retrieved",
            content = @Content(
                    mediaType = "application/json",
                    schema = @Schema(implementation = PublicSettingsResponse.class),
                    examples = @ExampleObject(
                            value = """
                                    {
                                      "maxHourlyPriceCents": 0,
                                      "paidBookingsEnabled": false
                                    }
                                    """
                    )
            )
    )
    public PublicSettingsResponse getPublicSettings() {
        return new PublicSettingsResponse(
                settings.maxHourlyPriceCents(),
                settings.paidBookingsEnabled()
        );
    }

    public record PublicSettingsResponse(
            int maxHourlyPriceCents,
            boolean paidBookingsEnabled
    ) { }
}