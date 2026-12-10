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
import com.mentor.services.application.FieldError;
import com.mentor.services.application.ServiceRepository;
import com.mentor.services.domain.ServiceModality;
import com.mentor.services.domain.TutorService;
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
    private ServiceRepository serviceRepository;
    private Clock fixedClock;
    private CreateScheduleUseCase createUseCase;
    private DeleteScheduleUseCase deleteUseCase;
    private UUID ownedServiceId;

    @BeforeEach
    void setUp() {
        repository = mock(ScheduleRepository.class);
        serviceRepository = mock(ServiceRepository.class);
        fixedClock = Clock.fixed(Instant.parse("2026-12-10T10:00:00Z"), ZoneOffset.UTC);
        createUseCase = new CreateScheduleUseCase(repository, serviceRepository, fixedClock);
        deleteUseCase = new DeleteScheduleUseCase(repository);
        when(repository.save(any(ScheduleSlot.class))).thenAnswer(inv -> inv.getArgument(0));

        ownedServiceId = UUID.randomUUID();
        TutorService ownedService = new TutorService(
                ownedServiceId,
                "tutor-1",
                "Cálculo Diferencial - Tutorías",
                "Cálculo",
                "Sesión práctica de resolución de ejercicios para estudiantes.",
                ServiceModality.VIRTUAL,
                null,
                0,
                60,
                true,
                Instant.parse("2026-12-09T10:00:00Z"),
                Instant.parse("2026-12-09T10:00:00Z")
        );
        when(serviceRepository.findById(ownedServiceId)).thenReturn(Optional.of(ownedService));
    }

    @Test
    void nonTutorCannotCreateSchedule() {
        ErrorResponseException ex = assertThrows(
                ErrorResponseException.class,
                () -> createUseCase.execute(
                        "student-1",
                        List.of("STUDENT"),
                        ownedServiceId,
                        Instant.parse("2026-12-10T12:00:00Z"),
                        Instant.parse("2026-12-10T13:00:00Z")
                )
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verify(repository, never()).save(any());
    }

    @Test
    @SuppressWarnings("unchecked")
    void rejectsNullServiceIdOnCreation() {
        ErrorResponseException ex = assertThrows(
                ErrorResponseException.class,
                () -> createUseCase.execute(
                        "tutor-1",
                        List.of("TUTOR"),
                        null,
                        Instant.parse("2026-12-10T12:00:00Z"),
                        Instant.parse("2026-12-10T13:00:00Z")
                )
        );
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertEquals("VALIDATION_ERROR", ex.getBody().getProperties().get("code"));
        List<FieldError> fieldErrors = (List<FieldError>) ex.getBody().getProperties().get("fieldErrors");
        assertEquals("serviceId", fieldErrors.get(0).field());
        verify(repository, never()).save(any());
    }

    @Test
    void rejectsScheduleCreationWhenServiceDoesNotExist() {
        UUID missingServiceId = UUID.randomUUID();
        when(serviceRepository.findById(missingServiceId)).thenReturn(Optional.empty());

        ErrorResponseException ex = assertThrows(
                ErrorResponseException.class,
                () -> createUseCase.execute(
                        "tutor-1",
                        List.of("TUTOR"),
                        missingServiceId,
                        Instant.parse("2026-12-10T12:00:00Z"),
                        Instant.parse("2026-12-10T13:00:00Z")
                )
        );
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
        assertEquals("SERVICE_NOT_FOUND", ex.getBody().getProperties().get("code"));
        verify(repository, never()).save(any());
    }

    @Test
    void rejectsScheduleCreationWhenTutorDoesNotOwnService() {
        ErrorResponseException ex = assertThrows(
                ErrorResponseException.class,
                () -> createUseCase.execute(
                        "other-tutor",
                        List.of("TUTOR"),
                        ownedServiceId,
                        Instant.parse("2026-12-10T12:00:00Z"),
                        Instant.parse("2026-12-10T13:00:00Z")
                )
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        assertEquals("NOT_SERVICE_OWNER", ex.getBody().getProperties().get("code"));
        verify(repository, never()).save(any());
    }

    @Test
    void createsSlotConvertingOffsetTimeToUtcWithAvailableStatus() {
        Instant startsUtc = OffsetDateTime.parse("2026-12-10T09:00:00-05:00").toInstant(); // 14:00:00Z
        Instant endsUtc = OffsetDateTime.parse("2026-12-10T10:30:00-05:00").toInstant();   // 15:30:00Z
        when(repository.findActiveByTutorAndRange("tutor-1", startsUtc, endsUtc)).thenReturn(List.of());

        ScheduleResponse response = createUseCase.execute(
                "tutor-1",
                List.of("TUTOR"),
                ownedServiceId,
                startsUtc,
                endsUtc
        );

        assertEquals(ownedServiceId, response.serviceId());
        assertEquals(Instant.parse("2026-12-10T14:00:00Z"), response.startsAt());
        assertEquals(Instant.parse("2026-12-10T15:30:00Z"), response.endsAt());
        assertEquals("AVAILABLE", response.status());
        verify(repository).save(any(ScheduleSlot.class));
    }

    @Test
    void rejectsOverlappingSlotWithConflict() {
        Instant starts = Instant.parse("2026-12-10T14:00:00Z");
        Instant ends = Instant.parse("2026-12-10T15:00:00Z");

        ScheduleSlot existing = new ScheduleSlot(
                UUID.randomUUID(),
                "tutor-1",
                ownedServiceId,
                Instant.parse("2026-12-10T14:30:00Z"),
                Instant.parse("2026-12-10T15:30:00Z"),
                true,
                Instant.parse("2026-12-10T10:00:00Z"),
                Instant.parse("2026-12-10T10:00:00Z")
        );
        when(repository.findActiveByTutorAndRange("tutor-1", starts, ends)).thenReturn(List.of(existing));

        ErrorResponseException ex = assertThrows(
                ErrorResponseException.class,
                () -> createUseCase.execute("tutor-1", List.of("TUTOR"), ownedServiceId, starts, ends)
        );
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        assertEquals("SCHEDULE_OVERLAP", ex.getBody().getProperties().get("code"));
    }

    @Test
    void rejectsPastAndInvalidDurationWithContractErrorCodes() {
        ErrorResponseException pastEx = assertThrows(
                ErrorResponseException.class,
                () -> createUseCase.execute(
                        "tutor-1",
                        List.of("TUTOR"),
                        ownedServiceId,
                        Instant.parse("2026-12-10T09:00:00Z"),
                        Instant.parse("2026-12-10T10:00:00Z")
                )
        );
        assertEquals(HttpStatus.BAD_REQUEST, pastEx.getStatusCode());
        assertEquals("SLOT_IN_PAST", pastEx.getBody().getProperties().get("code"));

        ErrorResponseException durationEx = assertThrows(
                ErrorResponseException.class,
                () -> createUseCase.execute(
                        "tutor-1",
                        List.of("TUTOR"),
                        ownedServiceId,
                        Instant.parse("2026-12-10T12:00:00Z"),
                        Instant.parse("2026-12-10T12:10:00Z")
                )
        );
        assertEquals(HttpStatus.BAD_REQUEST, durationEx.getStatusCode());
        assertEquals("INVALID_SLOT_DURATION", durationEx.getBody().getProperties().get("code"));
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