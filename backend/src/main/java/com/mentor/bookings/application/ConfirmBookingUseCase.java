package com.mentor.bookings.application;

import com.mentor.bookings.domain.Booking;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.ErrorResponseException;

/**
 * The tutor accepts a PENDING request. Confirming locks the slot and rejects every other PENDING
 * request for that slot with reason code SLOT_ASSIGNED_TO_ANOTHER_BOOKING (contract 2.3.1).
 */
@Service
public class ConfirmBookingUseCase {

    public static final String SLOT_ASSIGNED_TO_ANOTHER_BOOKING = "SLOT_ASSIGNED_TO_ANOTHER_BOOKING";

    private final BookingRepository repository;
    private final Clock clock;

    public ConfirmBookingUseCase(BookingRepository repository, Clock clock) {
        this.repository = repository;
        this.clock = clock;
    }

    @Transactional
    public BookingResponse execute(String actorKeycloakId, UUID bookingId) {
        Booking booking = repository.findByIdForUpdate(bookingId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Not found", "Booking not found", "NOT_FOUND"));

        if (!booking.isTutor(actorKeycloakId)) {
            throw error(HttpStatus.FORBIDDEN, "Forbidden", "Only the tutor of this booking can confirm it", "FORBIDDEN");
        }

        Instant now = Instant.now(clock);
        if (!booking.canBeAnswered(now) || booking.slotId() == null) {
            throw error(HttpStatus.CONFLICT, "Invalid booking transition",
                    "The booking cannot be confirmed in its current state", "INVALID_BOOKING_TRANSITION");
        }
        if (repository.existsConfirmedForSlot(booking.slotId())) {
            throw slotTaken();
        }

        Booking confirmed;
        try {
            confirmed = repository.save(booking.confirm(now));
        } catch (DataIntegrityViolationException concurrentConfirmation) {
            // The unique index on confirmed slots decided a race with another tutor request.
            throw slotTaken();
        }
        repository.rejectOtherPendingForSlot(booking.slotId(), booking.id(), SLOT_ASSIGNED_TO_ANOTHER_BOOKING, now);
        return BookingResponse.from(confirmed);
    }

    private static ErrorResponseException slotTaken() {
        return error(HttpStatus.CONFLICT, "Slot taken", "The slot already has a confirmed booking", "SLOT_TAKEN");
    }

    private static ErrorResponseException error(HttpStatus status, String title, String detail, String code) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setTitle(title);
        problem.setProperty("code", code);
        return new ErrorResponseException(status, problem, null);
    }
}
