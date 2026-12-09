package com.mentor.schedules;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mentor.schedules.application.CreateScheduleUseCase;
import com.mentor.schedules.application.DeleteScheduleUseCase;
import com.mentor.schedules.application.ScheduleRepository;
import com.mentor.schedules.application.ScheduleResponse;
import com.mentor.schedules.domain.ScheduleSlot;
import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.ErrorResponseException;

class ScheduleEndpointsTests {

    private ScheduleRepository repository;
    private Clock fixedClock;
    private CreateScheduleUseCase createUseCase;
    private DeleteScheduleUseCase deleteUseCase;

    @BeforeEach
    void setUp() {
        repository = mock(ScheduleRepository.class);
        fixedClock = Clock.fixed(Instant.parse("2026-12-10T10:00:00Z"), ZoneOffset.UTC);
        createUseCase = new CreateScheduleUseCase(repository, fixedClock);
        deleteUseCase = new DeleteScheduleUseCase(repository);
        when(repository.save(any(ScheduleSlot.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void nonTutorCannotCreateSchedule() {
        ErrorResponseException ex = assertThrows(
                ErrorResponseException.class,
                () -> createUseCase.execute(
                        "student-1",
                        List.of("STUDENT"),
                        null,
                        Instant.parse("2026-12-10T12:00:00Z"),
                        Instant.parse("2026-12-10T13:00:00Z")
                )
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verify(repository, never()).save(any());
    }

    @Test
    void createsSlotConvertingOffsetTimeToUtc() {
        Instant startUtc = OffsetDateTime.parse("2026-12-10T09:00:00-05:00").toInstant(); // 14:00:00Z
        Instant endUtc = OffsetDateTime.parse("2026-12-10T10:30:00-05:00").toInstant();   // 15:30:00Z
        when(repository.findActiveByTutorAndRange("tutor-1", startUtc, endUtc)).thenReturn(List.of());

        ScheduleResponse response = createUseCase.execute(
                "tutor-1",
                List.of("TUTOR"),
                null,
                startUtc,
                endUtc
        );

        assertEquals(Instant.parse("2026-12-10T14:00:00Z"), response.startAt());
        assertEquals(Instant.parse("2026-12-10T15:30:00Z"), response.endAt());
        verify(repository).save(any(ScheduleSlot.class));
    }

    @Test
    void rejectsOverlappingSlotWithConflict() {
        Instant start = Instant.parse("2026-12-10T14:00:00Z");
        Instant end = Instant.parse("2026-12-10T15:00:00Z");

        ScheduleSlot existing = new ScheduleSlot(
                UUID.randomUUID(),
                "tutor-1",
                null,
                Instant.parse("2026-12-10T14:30:00Z"),
                Instant.parse("2026-12-10T15:30:00Z"),
                true,
                Instant.parse("2026-12-10T10:00:00Z"),
                Instant.parse("2026-12-10T10:00:00Z")
        );
        when(repository.findActiveByTutorAndRange("tutor-1", start, end)).thenReturn(List.of(existing));

        ErrorResponseException ex = assertThrows(
                ErrorResponseException.class,
                () -> createUseCase.execute("tutor-1", List.of("TUTOR"), null, start, end)
        );
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void rejectsPastOrInvalidDurationSlot() {
        assertThrows(
                ErrorResponseException.class,
                () -> createUseCase.execute(
                        "tutor-1",
                        List.of("TUTOR"),
                        null,
                        Instant.parse("2026-12-10T09:00:00Z"),
                        Instant.parse("2026-12-10T10:00:00Z")
                )
        );
        assertThrows(
                ErrorResponseException.class,
                () -> createUseCase.execute(
                        "tutor-1",
                        List.of("TUTOR"),
                        null,
                        Instant.parse("2026-12-10T12:00:00Z"),
                        Instant.parse("2026-12-10T12:10:00Z")
                )
        );
    }

    @Test
    void nonOwnerCannotDeleteScheduleSlot() {
        UUID slotId = UUID.randomUUID();
        ScheduleSlot slot = new ScheduleSlot(
                slotId,
                "tutor-owner",
                null,
                Instant.parse("2026-12-10T14:00:00Z"),
                Instant.parse("2026-12-10T15:00:00Z"),
                true,
                Instant.parse("2026-12-10T10:00:00Z"),
                Instant.parse("2026-12-10T10:00:00Z")
        );
        when(repository.findById(slotId)).thenReturn(Optional.of(slot));

        ErrorResponseException ex = assertThrows(
                ErrorResponseException.class,
                () -> deleteUseCase.execute(slotId, "other-tutor", List.of("TUTOR"))
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verify(repository, never()).deleteById(slotId);
    }
}