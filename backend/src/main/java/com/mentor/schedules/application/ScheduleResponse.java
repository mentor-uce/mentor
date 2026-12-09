package com.mentor.schedules.application;

import com.mentor.schedules.domain.ScheduleSlot;
import java.time.Instant;
import java.util.UUID;

public record ScheduleResponse(
        UUID id,
        String tutorKeycloakId,
        UUID serviceId,
        Instant startAt,
        Instant endAt,
        boolean active,
        Instant createdAt,
        Instant updatedAt
) {
    public static ScheduleResponse from(ScheduleSlot slot) {
        return new ScheduleResponse(
                slot.id(),
                slot.tutorKeycloakId(),
                slot.serviceId(),
                slot.startAt(),
                slot.endAt(),
                slot.active(),
                slot.createdAt(),
                slot.updatedAt()
        );
    }
}