package com.mentor.schedules.application;

import com.mentor.schedules.domain.ScheduleSlot;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ScheduleRepository {
    ScheduleSlot save(ScheduleSlot slot);
    Optional<ScheduleSlot> findById(UUID id);
    List<ScheduleSlot> findActiveByTutorAndRange(String tutorKeycloakId, Instant startAt, Instant endAt);
    List<ScheduleSlot> findActiveByTutorKeycloakId(String tutorKeycloakId);
    List<ScheduleSlot> findAvailableByServiceId(UUID serviceId, Instant now);
    void deleteById(UUID id);
}