package com.mentor.bookings.presentation;

import com.mentor.bookings.application.BookingResponse;
import com.mentor.bookings.application.CreateBookingUseCase;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/bookings")
@Tag(name = "Bookings", description = "Free tutoring session bookings (first slice)")
public class BookingController {

    private final CreateBookingUseCase createBookingUseCase;

    public BookingController(CreateBookingUseCase createBookingUseCase) {
        this.createBookingUseCase = createBookingUseCase;
    }

    @PostMapping
    @SecurityRequirement(name = "bearerAuth")
    @Operation(
            summary = "Request a free booking",
            description = "Creates a PENDING booking for a free service slot. A PENDING booking does not lock the slot. "
                    + "The Idempotency-Key header (UUID) is mandatory: repeating the same key and payload returns the same booking."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Booking created in PENDING state"),
            @ApiResponse(responseCode = "400", description = "IDEMPOTENCY_KEY_REQUIRED, VALIDATION_ERROR, PAID_BOOKINGS_DISABLED, SERVICE_NOT_AVAILABLE, SLOT_SERVICE_MISMATCH, SLOT_DURATION_MISMATCH or SLOT_IN_PAST"),
            @ApiResponse(responseCode = "403", description = "FORBIDDEN (not a STUDENT) or CANNOT_BOOK_OWN_SERVICE"),
            @ApiResponse(responseCode = "404", description = "NOT_FOUND (service or slot)"),
            @ApiResponse(responseCode = "409", description = "SLOT_TAKEN, DUPLICATE_BOOKING, IDEMPOTENCY_KEY_REUSED or REQUEST_IN_PROGRESS")
    })
    public ResponseEntity<BookingResponse> create(
            @AuthenticationPrincipal Jwt jwt,
            Authentication authentication,
            @Parameter(description = "UUID that makes the request safe to retry", required = true)
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @RequestBody CreateBookingRequest request
    ) {
        BookingResponse created = createBookingUseCase.execute(
                jwt.getSubject(),
                extractRoles(authentication),
                idempotencyKey,
                request.serviceId(),
                request.slotId(),
                request.note()
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    private static List<String> extractRoles(Authentication authentication) {
        if (authentication == null) {
            return List.of();
        }
        return authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .filter(role -> List.of("ROLE_STUDENT", "ROLE_TUTOR", "ROLE_ADMIN").contains(role))
                .map(role -> role.substring(5))
                .distinct()
                .sorted()
                .toList();
    }

    @Schema(description = "Payload to request a free booking")
    public record CreateBookingRequest(
            @Schema(example = "550e8400-e29b-41d4-a716-446655440000", requiredMode = Schema.RequiredMode.REQUIRED)
            UUID serviceId,
            @Schema(example = "660e8400-e29b-41d4-a716-446655440000", requiredMode = Schema.RequiredMode.REQUIRED)
            UUID slotId,
            @Schema(example = "I need help with limits", maxLength = 500)
            String note
    ) { }
}
