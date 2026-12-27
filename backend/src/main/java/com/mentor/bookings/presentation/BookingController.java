package com.mentor.bookings.presentation;

import com.mentor.bookings.application.BookingResponse;
import com.mentor.bookings.application.CancelBookingUseCase;
import com.mentor.bookings.application.ConfirmBookingUseCase;
import com.mentor.bookings.application.CreateBookingUseCase;
import com.mentor.bookings.application.GetBookingUseCase;
import com.mentor.bookings.application.GetMyBookingsUseCase;
import com.mentor.bookings.application.RejectBookingUseCase;
import com.mentor.services.application.PageDto;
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
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/bookings")
@Tag(name = "Bookings", description = "Free tutoring session bookings (first slice)")
public class BookingController {

    private final CreateBookingUseCase createBookingUseCase;
    private final GetMyBookingsUseCase getMyBookingsUseCase;
    private final GetBookingUseCase getBookingUseCase;
    private final CancelBookingUseCase cancelBookingUseCase;
    private final ConfirmBookingUseCase confirmBookingUseCase;
    private final RejectBookingUseCase rejectBookingUseCase;

    public BookingController(
            CreateBookingUseCase createBookingUseCase,
            GetMyBookingsUseCase getMyBookingsUseCase,
            GetBookingUseCase getBookingUseCase,
            CancelBookingUseCase cancelBookingUseCase,
            ConfirmBookingUseCase confirmBookingUseCase,
            RejectBookingUseCase rejectBookingUseCase
    ) {
        this.createBookingUseCase = createBookingUseCase;
        this.getMyBookingsUseCase = getMyBookingsUseCase;
        this.getBookingUseCase = getBookingUseCase;
        this.cancelBookingUseCase = cancelBookingUseCase;
        this.confirmBookingUseCase = confirmBookingUseCase;
        this.rejectBookingUseCase = rejectBookingUseCase;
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

    @GetMapping("/mine")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(
            summary = "List my bookings",
            description = "Lists only the caller's own bookings, newest start first. role defaults to STUDENT "
                    + "(TUTOR only when the account has no STUDENT role). status is optional."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Page of bookings"),
            @ApiResponse(responseCode = "400", description = "VALIDATION_ERROR (role, status, page or size)"),
            @ApiResponse(responseCode = "403", description = "FORBIDDEN (the caller does not have the requested role)")
    })
    public PageDto<BookingResponse> mine(
            @AuthenticationPrincipal Jwt jwt,
            Authentication authentication,
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return getMyBookingsUseCase.execute(
                jwt.getSubject(), extractRoles(authentication), role, status, page, size);
    }

    @GetMapping("/{id}")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(
            summary = "Get a booking",
            description = "Returns the detail of one booking. Only its student and its tutor can read it."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Booking detail"),
            @ApiResponse(responseCode = "403", description = "FORBIDDEN (not a participant)"),
            @ApiResponse(responseCode = "404", description = "NOT_FOUND")
    })
    public BookingResponse detail(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return getBookingUseCase.execute(jwt.getSubject(), id);
    }

    @PostMapping("/{id}/cancel")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(
            summary = "Cancel a booking",
            description = "Either participant can cancel a PENDING or CONFIRMED booking before it starts. "
                    + "Cancelling a CONFIRMED booking frees the slot."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Booking cancelled, with cancellationActor"),
            @ApiResponse(responseCode = "400", description = "VALIDATION_ERROR (reason longer than 500 characters)"),
            @ApiResponse(responseCode = "403", description = "FORBIDDEN (not a participant)"),
            @ApiResponse(responseCode = "404", description = "NOT_FOUND"),
            @ApiResponse(responseCode = "409", description = "INVALID_BOOKING_TRANSITION (already started or not cancellable)")
    })
    public BookingResponse cancel(
            @PathVariable UUID id,
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody(required = false) CancelBookingRequest request
    ) {
        return cancelBookingUseCase.execute(jwt.getSubject(), id, request == null ? null : request.reason());
    }

    @PostMapping("/{id}/confirm")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(
            summary = "Confirm a booking request (tutor)",
            description = "The tutor of the booking confirms a PENDING request that has not started. The slot becomes locked "
                    + "and every other PENDING request for it is REJECTED with reasonCode SLOT_ASSIGNED_TO_ANOTHER_BOOKING."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Booking confirmed"),
            @ApiResponse(responseCode = "403", description = "FORBIDDEN (not the tutor of this booking)"),
            @ApiResponse(responseCode = "404", description = "NOT_FOUND"),
            @ApiResponse(responseCode = "409", description = "SLOT_TAKEN or INVALID_BOOKING_TRANSITION")
    })
    public BookingResponse confirm(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return confirmBookingUseCase.execute(jwt.getSubject(), id);
    }

    @PostMapping("/{id}/reject")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(
            summary = "Reject a booking request (tutor)",
            description = "The tutor of the booking declines a PENDING request that has not started, with an optional reason."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Booking rejected"),
            @ApiResponse(responseCode = "400", description = "VALIDATION_ERROR (reason longer than 500 characters)"),
            @ApiResponse(responseCode = "403", description = "FORBIDDEN (not the tutor of this booking)"),
            @ApiResponse(responseCode = "404", description = "NOT_FOUND"),
            @ApiResponse(responseCode = "409", description = "INVALID_BOOKING_TRANSITION")
    })
    public BookingResponse reject(
            @PathVariable UUID id,
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody(required = false) RejectBookingRequest request
    ) {
        return rejectBookingUseCase.execute(jwt.getSubject(), id, request == null ? null : request.reason());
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

    @Schema(description = "Optional reason for rejecting a booking request")
    public record RejectBookingRequest(
            @Schema(example = "I am not available at that time", maxLength = 500, nullable = true)
            String reason
    ) { }

    @Schema(description = "Optional reason for cancelling a booking")
    public record CancelBookingRequest(
            @Schema(example = "I can no longer attend", maxLength = 500, nullable = true)
            String reason
    ) { }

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
