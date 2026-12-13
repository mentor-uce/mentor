package com.mentor.bookings.domain;

import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

public class Booking {

    public static final int MAX_NOTE_LENGTH = 500;

    private final UUID id;
    private final UUID serviceId;
    private final UUID slotId;
    private final String studentKeycloakId;
    private final String tutorKeycloakId;
    private final Instant startsAt;
    private final Instant endsAt;
    private final BookingStatus status;
    private final String note;
    private final int agreedPriceCents;
    private final String reasonCode;
    private final String cancellationActor;
    private final String cancellationReason;
    private final Instant createdAt;
    private final Instant updatedAt;

    public Booking(
            UUID id,
            UUID serviceId,
            UUID slotId,
            String studentKeycloakId,
            String tutorKeycloakId,
            Instant startsAt,
            Instant endsAt,
            BookingStatus status,
            String note,
            int agreedPriceCents,
            String reasonCode,
            String cancellationActor,
            String cancellationReason,
            Instant createdAt,
            Instant updatedAt
    ) {
        this.id = Objects.requireNonNull(id, "id must not be null");
        this.serviceId = Objects.requireNonNull(serviceId, "serviceId must not be null");
        this.slotId = slotId;
        this.studentKeycloakId = requireNonBlank(studentKeycloakId, "studentKeycloakId must not be blank");
        this.tutorKeycloakId = requireNonBlank(tutorKeycloakId, "tutorKeycloakId must not be blank");
        this.startsAt = Objects.requireNonNull(startsAt, "startsAt must not be null");
        this.endsAt = Objects.requireNonNull(endsAt, "endsAt must not be null");
        this.status = Objects.requireNonNull(status, "status must not be null");
        if (!endsAt.isAfter(startsAt)) {
            throw new IllegalArgumentException("endsAt must be after startsAt");
        }
        if (note != null && note.length() > MAX_NOTE_LENGTH) {
            throw new IllegalArgumentException("note must be at most 500 characters");
        }
        if (agreedPriceCents < 0) {
            throw new IllegalArgumentException("agreedPriceCents must be non-negative");
        }
        this.note = note;
        this.agreedPriceCents = agreedPriceCents;
        this.reasonCode = reasonCode;
        this.cancellationActor = cancellationActor;
        this.cancellationReason = cancellationReason;
        this.createdAt = Objects.requireNonNull(createdAt, "createdAt must not be null");
        this.updatedAt = Objects.requireNonNull(updatedAt, "updatedAt must not be null");
    }

    /** Creates a free (price 0) booking request in PENDING state. */
    public static Booking requestFree(
            UUID serviceId,
            UUID slotId,
            String studentKeycloakId,
            String tutorKeycloakId,
            Instant startsAt,
            Instant endsAt,
            String note,
            Instant now
    ) {
        Objects.requireNonNull(slotId, "slotId must not be null");
        return new Booking(
                UUID.randomUUID(),
                serviceId,
                slotId,
                studentKeycloakId,
                tutorKeycloakId,
                startsAt,
                endsAt,
                BookingStatus.PENDING,
                note,
                0,
                null,
                null,
                null,
                now,
                now
        );
    }

    /** Actions the caller-independent state machine allows from the current status. */
    public List<String> allowedActions() {
        return status == BookingStatus.PENDING || status == BookingStatus.CONFIRMED
                ? List.of("CANCEL")
                : List.of();
    }

    public boolean isParticipant(String keycloakId) {
        return studentKeycloakId.equals(keycloakId) || tutorKeycloakId.equals(keycloakId);
    }

    /** Which side of the booking the given user is, or null if they are not a participant. */
    public String participantRole(String keycloakId) {
        if (studentKeycloakId.equals(keycloakId)) {
            return "STUDENT";
        }
        if (tutorKeycloakId.equals(keycloakId)) {
            return "TUTOR";
        }
        return null;
    }

    /** A booking can be cancelled while it is PENDING or CONFIRMED and has not started yet. */
    public boolean canBeCancelled(Instant now) {
        return (status == BookingStatus.PENDING || status == BookingStatus.CONFIRMED) && now.isBefore(startsAt);
    }

    /** Returns a CANCELLED copy. Cancelling a CONFIRMED booking frees its slot. */
    public Booking cancel(String actor, String reason, Instant now) {
        if (!canBeCancelled(now)) {
            throw new IllegalStateException("Booking cannot be cancelled in its current state");
        }
        return new Booking(
                id, serviceId, slotId, studentKeycloakId, tutorKeycloakId, startsAt, endsAt,
                BookingStatus.CANCELLED, note, agreedPriceCents, reasonCode,
                actor, reason, createdAt, now
        );
    }

    public boolean isTutor(String keycloakId) {
        return tutorKeycloakId.equals(keycloakId);
    }

    /** A request can be answered by the tutor while it is PENDING and has not started yet. */
    public boolean canBeAnswered(Instant now) {
        return status == BookingStatus.PENDING && now.isBefore(startsAt);
    }

    /** Returns a CONFIRMED copy. Only a PENDING booking that has not started can be confirmed. */
    public Booking confirm(Instant now) {
        if (!canBeAnswered(now)) {
            throw new IllegalStateException("Booking cannot be confirmed in its current state");
        }
        return new Booking(
                id, serviceId, slotId, studentKeycloakId, tutorKeycloakId, startsAt, endsAt,
                BookingStatus.CONFIRMED, note, agreedPriceCents, reasonCode,
                cancellationActor, cancellationReason, createdAt, now
        );
    }

    /** Returns a REJECTED copy that keeps the tutor's optional reason. */
    public Booking reject(String reason, Instant now) {
        if (!canBeAnswered(now)) {
            throw new IllegalStateException("Booking cannot be rejected in its current state");
        }
        return new Booking(
                id, serviceId, slotId, studentKeycloakId, tutorKeycloakId, startsAt, endsAt,
                BookingStatus.REJECTED, note, agreedPriceCents, reasonCode,
                cancellationActor, reason, createdAt, now
        );
    }

    public boolean paymentRequired() {
        return agreedPriceCents > 0;
    }

    private static String requireNonBlank(String value, String message) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(message);
        }
        return value;
    }

    public UUID id() { return id; }
    public UUID serviceId() { return serviceId; }
    public UUID slotId() { return slotId; }
    public String studentKeycloakId() { return studentKeycloakId; }
    public String tutorKeycloakId() { return tutorKeycloakId; }
    public Instant startsAt() { return startsAt; }
    public Instant endsAt() { return endsAt; }
    public BookingStatus status() { return status; }
    public String note() { return note; }
    public int agreedPriceCents() { return agreedPriceCents; }
    public String reasonCode() { return reasonCode; }
    public String cancellationActor() { return cancellationActor; }
    public String cancellationReason() { return cancellationReason; }
    public Instant createdAt() { return createdAt; }
    public Instant updatedAt() { return updatedAt; }
}
