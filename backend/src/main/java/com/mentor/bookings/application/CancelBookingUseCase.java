package com.mentor.bookings.application;

import com.mentor.bookings.domain.Booking;
import com.mentor.services.application.FieldError;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.ErrorResponseException;

@Service
public class CancelBookingUseCase {

    private final BookingRepository repository;
    private final Clock clock;

    public CancelBookingUseCase(BookingRepository repository, Clock clock) {
        this.repository = repository;
        this.clock = clock;
    }

    @Transactional
    public BookingResponse execute(String actorKeycloakId, UUID bookingId, String reason) {
        String cleanReason = reason == null || reason.isBlank() ? null : reason.trim();
        if (cleanReason != null && cleanReason.length() > Booking.MAX_NOTE_LENGTH) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Request validation failed");
            problem.setTitle("Validation error");
            problem.setProperty("code", "VALIDATION_ERROR");
            problem.setProperty("fieldErrors", List.of(
                    new FieldError("reason", "MAX_LENGTH", "reason must be at most 500 characters")));
            throw new ErrorResponseException(HttpStatus.BAD_REQUEST, problem, null);
        }

        Booking booking = repository.findByIdForUpdate(bookingId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Not found", "Booking not found", "NOT_FOUND"));

        String actorRole = booking.participantRole(actorKeycloakId);
        if (actorRole == null) {
            throw error(HttpStatus.FORBIDDEN, "Forbidden", "Only the student or the tutor can cancel this booking", "FORBIDDEN");
        }

        Instant now = Instant.now(clock);
        if (!booking.canBeCancelled(now)) {
            throw error(HttpStatus.CONFLICT, "Invalid booking transition",
                    "The booking cannot be cancelled in its current state", "INVALID_BOOKING_TRANSITION");
        }

        Booking cancelled = repository.save(booking.cancel(actorRole, cleanReason, now));
        return BookingResponse.from(cancelled);
    }

    private static ErrorResponseException error(HttpStatus status, String title, String detail, String code) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setTitle(title);
        problem.setProperty("code", code);
        return new ErrorResponseException(status, problem, null);
    }
}
