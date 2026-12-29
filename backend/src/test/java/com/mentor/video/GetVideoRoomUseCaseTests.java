package com.mentor.video;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.mentor.bookings.application.BookingRepository;
import com.mentor.bookings.domain.Booking;
import com.mentor.bookings.domain.BookingStatus;
import com.mentor.services.application.ServiceRepository;
import com.mentor.services.domain.ServiceModality;
import com.mentor.services.domain.TutorService;
import com.mentor.video.application.GetVideoRoomUseCase;
import com.mentor.video.application.VideoRoomResponse;
import com.mentor.video.domain.VideoProvider;
import com.mentor.video.infrastructure.DummyVideoProvider;
import com.mentor.video.infrastructure.ZoomVideoProvider;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.ErrorResponseException;

class GetVideoRoomUseCaseTests {

    private static final Instant STARTS = Instant.parse("2026-12-28T15:00:00Z");
    private static final Instant ENDS = Instant.parse("2026-12-28T16:00:00Z");
    private static final Instant OPENS = Instant.parse("2026-12-28T14:50:00Z");
    private static final Instant CLOSES = Instant.parse("2026-12-28T16:15:00Z");

    private final VideoProvider zoom = new ZoomVideoProvider("test-key", "test-only-secret-with-at-least-32-chars");
    private BookingRepository bookings;
    private ServiceRepository services;

    @BeforeEach
    void setUp() {
        bookings = mock(BookingRepository.class);
        services = mock(ServiceRepository.class);
    }

    @Test
    void bothParticipantsGetTheSameRoom() {
        UUID id = stored(BookingStatus.CONFIRMED, ServiceModality.VIRTUAL);

        VideoRoomResponse student = at(STARTS, zoom).execute("student-1", id);
        VideoRoomResponse tutor = at(STARTS, zoom).execute("tutor-1", id);

        assertEquals("READY", student.status());
        assertEquals("ZOOM", student.provider());
        assertEquals("mentor-" + id, student.sessionName());
        assertEquals(student.sessionName(), tutor.sessionName());
        assertNull(student.joinUrl());
        assertNotNull(student.accessToken());
        assertEquals(OPENS, student.opensAt());
        assertEquals(CLOSES, student.closesAt());
    }

    @Test
    void theRoomOnlyOpensInsideItsWindow() {
        UUID id = stored(BookingStatus.CONFIRMED, ServiceModality.VIRTUAL);

        assertEquals("READY", at(OPENS, zoom).execute("student-1", id).status());
        assertEquals("READY", at(CLOSES.minusSeconds(1), zoom).execute("student-1", id).status());
        assertError(HttpStatus.CONFLICT, "ROOM_NOT_AVAILABLE", at(OPENS.minusSeconds(1), zoom), "student-1", id);
        assertError(HttpStatus.CONFLICT, "ROOM_NOT_AVAILABLE", at(CLOSES, zoom), "student-1", id);
    }

    @Test
    void onlyConfirmedVirtualBookingsHaveARoom() {
        for (BookingStatus status : BookingStatus.values()) {
            if (status != BookingStatus.CONFIRMED) {
                UUID id = stored(status, ServiceModality.VIRTUAL);
                assertError(HttpStatus.CONFLICT, "ROOM_NOT_AVAILABLE", at(STARTS, zoom), "student-1", id);
            }
        }
        UUID inPerson = stored(BookingStatus.CONFIRMED, ServiceModality.IN_PERSON);
        assertError(HttpStatus.CONFLICT, "ROOM_NOT_AVAILABLE", at(STARTS, zoom), "student-1", inPerson);
    }

    @Test
    void strangersAndUnknownBookingsAreRejected() {
        UUID id = stored(BookingStatus.CONFIRMED, ServiceModality.VIRTUAL);

        assertError(HttpStatus.FORBIDDEN, "FORBIDDEN", at(STARTS, zoom), "stranger", id);
        assertError(HttpStatus.NOT_FOUND, "NOT_FOUND", at(STARTS, zoom), "student-1", UUID.randomUUID());
    }

    @Test
    void providerProblemsAreReportedWithTheContractCodes() {
        UUID id = stored(BookingStatus.CONFIRMED, ServiceModality.VIRTUAL);

        assertError(HttpStatus.SERVICE_UNAVAILABLE, "ROOM_PROVISIONING",
                at(STARTS, new DummyVideoProvider("DUMMY")), "student-1", id);
        assertError(HttpStatus.SERVICE_UNAVAILABLE, "VIDEO_PROVIDER_UNAVAILABLE",
                at(STARTS, new ZoomVideoProvider("", "")), "student-1", id);
    }

    private GetVideoRoomUseCase at(Instant now, VideoProvider provider) {
        return new GetVideoRoomUseCase(bookings, services, provider, Clock.fixed(now, ZoneOffset.UTC));
    }

    private UUID stored(BookingStatus status, ServiceModality modality) {
        Instant created = STARTS.minusSeconds(86_400);
        TutorService service = TutorService.create("tutor-1", "Calculus tutoring", "Calculus",
                "Practice session for students.", modality,
                modality == ServiceModality.VIRTUAL ? null : "Main library", 0, 60, created);
        Booking booking = new Booking(UUID.randomUUID(), service.id(), UUID.randomUUID(), "student-1", "tutor-1",
                STARTS, ENDS, status, null, 0, null, null, null, created, created);
        when(services.findById(service.id())).thenReturn(Optional.of(service));
        when(bookings.findById(booking.id())).thenReturn(Optional.of(booking));
        return booking.id();
    }

    private static void assertError(
            HttpStatus status, String code, GetVideoRoomUseCase useCase, String actor, UUID bookingId
    ) {
        ErrorResponseException ex = assertThrows(ErrorResponseException.class, () -> useCase.execute(actor, bookingId));
        assertEquals(status, ex.getStatusCode());
        assertEquals(code, ex.getBody().getProperties().get("code"));
    }
}
