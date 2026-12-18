package com.mentor.bookings;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mentor.bookings.application.BookingRepository;
import com.mentor.bookings.application.BookingResponse;
import com.mentor.bookings.application.CancelBookingUseCase;
import com.mentor.bookings.domain.Booking;
import com.mentor.bookings.domain.BookingStatus;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.ErrorResponseException;

class CancelBookingUseCaseTests {

    private static final Instant NOW = Instant.parse("2026-12-10T10:00:00Z");
    private static final Instant STARTS = Instant.parse("2026-12-11T15:00:00Z");
    private static final Instant ENDS = Instant.parse("2026-12-11T16:00:00Z");

    private BookingRepository repository;
    private CancelBookingUseCase useCase;

    @BeforeEach
    void setUp() {
        repository = mock(BookingRepository.class);
        useCase = new CancelBookingUseCase(repository, Clock.fixed(NOW, ZoneOffset.UTC));
        when(repository.save(any(Booking.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void studentCancelsAPendingBooking() {
        Booking booking = stored(BookingStatus.PENDING, STARTS);

        BookingResponse response = useCase.execute("student-1", booking.id(), "  Cannot attend  ");

        assertEquals("CANCELLED", response.status());
        assertEquals("STUDENT", response.cancellationActor());
        assertEquals(List.of(), response.allowedActions());
        assertEquals(NOW, response.updatedAt());
        verify(repository).save(any(Booking.class));
    }

    @Test
    void tutorCancelsAConfirmedBooking() {
        Booking booking = stored(BookingStatus.CONFIRMED, STARTS);

        BookingResponse response = useCase.execute("tutor-1", booking.id(), null);

        assertEquals("CANCELLED", response.status());
        assertEquals("TUTOR", response.cancellationActor());
    }

    @Test
    void reasonIsOptionalAndBlankReasonIsStoredAsNull() {
        Booking booking = stored(BookingStatus.PENDING, STARTS);
        useCase.execute("student-1", booking.id(), "   ");

        org.mockito.ArgumentCaptor<Booking> saved = org.mockito.ArgumentCaptor.forClass(Booking.class);
        verify(repository).save(saved.capture());
        assertNull(saved.getValue().cancellationReason());
    }

    @Test
    void acceptsAReasonOfFiveHundredCharacters() {
        Booking booking = stored(BookingStatus.PENDING, STARTS);
        BookingResponse response = useCase.execute("student-1", booking.id(), "x".repeat(500));
        assertEquals("CANCELLED", response.status());
    }

    @Test
    void rejectsAReasonLongerThanFiveHundredCharacters() {
        Booking booking = stored(BookingStatus.PENDING, STARTS);
        assertError(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                () -> useCase.execute("student-1", booking.id(), "x".repeat(501)));
        verify(repository, never()).save(any());
    }

    @Test
    void returnsNotFoundForAnUnknownBooking() {
        UUID id = UUID.randomUUID();
        when(repository.findByIdForUpdate(id)).thenReturn(Optional.empty());
        assertError(HttpStatus.NOT_FOUND, "NOT_FOUND", () -> useCase.execute("student-1", id, null));
    }

    @Test
    void strangersCannotCancel() {
        Booking booking = stored(BookingStatus.PENDING, STARTS);
        assertError(HttpStatus.FORBIDDEN, "FORBIDDEN", () -> useCase.execute("someone-else", booking.id(), null));
        verify(repository, never()).save(any());
    }

    @Test
    void cannotCancelOnceTheSessionHasStarted() {
        Booking started = stored(BookingStatus.CONFIRMED, NOW.minusSeconds(60));
        assertError(HttpStatus.CONFLICT, "INVALID_BOOKING_TRANSITION",
                () -> useCase.execute("student-1", started.id(), null));
        verify(repository, never()).save(any());
    }

    @Test
    void cannotCancelAtTheExactStartInstant() {
        Booking atStart = stored(BookingStatus.PENDING, NOW);
        assertError(HttpStatus.CONFLICT, "INVALID_BOOKING_TRANSITION",
                () -> useCase.execute("student-1", atStart.id(), null));
    }

    @Test
    void onlyPendingAndConfirmedBookingsCanBeCancelled() {
        for (BookingStatus status : List.of(BookingStatus.REJECTED, BookingStatus.EXPIRED,
                BookingStatus.CANCELLED, BookingStatus.NO_SHOW, BookingStatus.COMPLETED)) {
            Booking booking = stored(status, STARTS);
            assertError(HttpStatus.CONFLICT, "INVALID_BOOKING_TRANSITION",
                    () -> useCase.execute("student-1", booking.id(), null));
        }
        verify(repository, never()).save(any());
    }

    private Booking stored(BookingStatus status, Instant startsAt) {
        Instant endsAt = startsAt.plusSeconds(3600);
        Booking booking = new Booking(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(),
                "student-1", "tutor-1", startsAt, endsAt, status, null, 0, null, null, null,
                NOW.minusSeconds(3600), NOW.minusSeconds(3600));
        when(repository.findByIdForUpdate(booking.id())).thenReturn(Optional.of(booking));
        return booking;
    }

    private static void assertError(HttpStatus status, String code, org.junit.jupiter.api.function.Executable call) {
        ErrorResponseException ex = assertThrows(ErrorResponseException.class, call);
        assertEquals(status, ex.getStatusCode());
        assertEquals(code, ex.getBody().getProperties().get("code"));
    }
}
