package com.mentor.bookings.application;

import com.mentor.bookings.domain.Booking;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface BookingRepository {

    Booking save(Booking booking);

    Optional<Booking> findById(UUID id);

    boolean existsConfirmedForSlot(UUID slotId);

    boolean existsActiveForStudentAndSlot(String studentKeycloakId, UUID slotId);

    /**
     * Tries to register an idempotency key for the caller.
     *
     * @return true if the key was new, false if it already existed
     */
    boolean claimIdempotencyKey(String studentKeycloakId, UUID key, String requestHash, Instant now);

    Optional<IdempotencyRecord> findIdempotencyRecord(String studentKeycloakId, UUID key);

    void attachBookingToIdempotencyKey(String studentKeycloakId, UUID key, UUID bookingId);

    record IdempotencyRecord(String requestHash, UUID bookingId) { }
}
