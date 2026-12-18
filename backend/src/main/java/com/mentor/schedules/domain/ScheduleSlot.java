package com.mentor.schedules.domain;

import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

public class ScheduleSlot {

    public static final int MIN_DURATION_MINUTES = 15;
    public static final int MAX_DURATION_MINUTES = 180;

    private final UUID id;
    private final String tutorKeycloakId;
    private final UUID serviceId;
    private final Instant startAt;
    private final Instant endAt;
    private final boolean active;
    private final Instant createdAt;
    private final Instant updatedAt;

    public ScheduleSlot(
            UUID id,
            String tutorKeycloakId,
            UUID serviceId,
            Instant startAt,
            Instant endAt,
            boolean active,
            Instant createdAt,
            Instant updatedAt
    ) {
        this.id = Objects.requireNonNull(id, "id must not be null");
        this.tutorKeycloakId = requireNonBlank(tutorKeycloakId, "tutorKeycloakId must not be blank");
        this.serviceId = serviceId;
        this.startAt = Objects.requireNonNull(startAt, "startAt must not be null");
        this.endAt = Objects.requireNonNull(endAt, "endAt must not be null");
        this.createdAt = Objects.requireNonNull(createdAt, "createdAt must not be null");
        this.updatedAt = Objects.requireNonNull(updatedAt, "updatedAt must not be null");

        if (!endAt.isAfter(startAt)) {
            throw new IllegalArgumentException("endAt must be after startAt");
        }

        long minutes = Duration.between(startAt, endAt).toMinutes();
        if (minutes < MIN_DURATION_MINUTES || minutes > MAX_DURATION_MINUTES) {
            throw new IllegalArgumentException("Schedule duration must be between 15 and 180 minutes");
        }

        this.active = active;
    }

    public static ScheduleSlot create(
            String tutorKeycloakId,
            UUID serviceId,
            Instant startAt,
            Instant endAt,
            Instant now
    ) {
        Objects.requireNonNull(serviceId, "serviceId must not be null");
        Objects.requireNonNull(startAt, "startAt must not be null");
        Objects.requireNonNull(now, "now must not be null");
        if (startAt.isBefore(now)) {
            throw new IllegalArgumentException("Schedule startAt cannot be in the past");
        }
        return new ScheduleSlot(
                UUID.randomUUID(),
                tutorKeycloakId,
                serviceId,
                startAt,
                endAt,
                true,
                now,
                now
        );
    }

    public boolean overlaps(Instant otherStart, Instant otherEnd) {
        return startAt.isBefore(otherEnd) && endAt.isAfter(otherStart);
    }

    private static String requireNonBlank(String value, String message) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(message);
        }
        return value.trim();
    }

    public UUID id() { return id; }
    public String tutorKeycloakId() { return tutorKeycloakId; }
    public UUID serviceId() { return serviceId; }
    public Instant startAt() { return startAt; }
    public Instant endAt() { return endAt; }
    public boolean active() { return active; }
    public Instant createdAt() { return createdAt; }
    public Instant updatedAt() { return updatedAt; }
}