package com.mentor.bookings.application;

import com.mentor.bookings.domain.Booking;
import com.mentor.bookings.domain.BookingStatus;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BookingRepository {

    Booking save(Booking booking);

    Optional<Booking> findById(UUID id);

    /** Same as findById but locks the row until the transaction ends. */
    Optional<Booking> findByIdForUpdate(UUID id);

    /**
     * Lists bookings where the user is the student or the tutor, newest start first.
     *
     * @param asTutor true to match tutor_keycloak_id, false to match student_keycloak_id
     * @param status  optional status filter
     */
    List<Booking> findByParticipant(String keycloakId, boolean asTutor, BookingStatus status, int limit, int offset);

    long countByParticipant(String keycloakId, boolean asTutor, BookingStatus status);

    boolean existsConfirmedForSlot(UUID slotId);

    /**
     * Rejects every other PENDING booking of the slot with the given reason code (used when one is confirmed).
     *
     * @return how many bookings were rejected
     */
    int rejectOtherPendingForSlot(UUID slotId, UUID confirmedBookingId, String reasonCode, Instant now);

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
