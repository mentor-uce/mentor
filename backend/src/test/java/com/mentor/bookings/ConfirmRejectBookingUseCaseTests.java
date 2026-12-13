package com.mentor.bookings;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mentor.bookings.application.BookingRepository;
import com.mentor.bookings.application.BookingResponse;
import com.mentor.bookings.application.ConfirmBookingUseCase;
import com.mentor.bookings.application.RejectBookingUseCase;
import com.mentor.bookings.domain.Booking;
import com.mentor.bookings.domain.BookingStatus;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.web.ErrorResponseException;

class ConfirmRejectBookingUseCaseTests {

    private static final Instant NOW = Instant.parse("2026-12-10T10:00:00Z");
    private static final Instant STARTS = Instant.parse("2026-12-11T15:00:00Z");

    private BookingRepository repository;
    private ConfirmBookingUseCase confirm;
    private RejectBookingUseCase reject;

    @BeforeEach
    void setUp() {
        repository = mock(BookingRepository.class);
        Clock clock = Clock.fixed(NOW, ZoneOffset.UTC);
        confirm = new ConfirmBookingUseCase(repository, clock);
        reject = new RejectBookingUseCase(repository, clock);
        when(repository.save(any(Booking.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void tutorConfirmsAPendingBookingAndTheOtherRequestsForTheSlotAreRejected() {
        Booking booking = stored(BookingStatus.PENDING, STARTS);

        BookingResponse response = confirm.execute("tutor-1", booking.id());

        assertEquals("CONFIRMED", response.status());
        assertEquals(NOW, response.updatedAt());
        verify(repository).rejectOtherPendingForSlot(
                booking.slotId(), booking.id(), "SLOT_ASSIGNED_TO_ANOTHER_BOOKING", NOW);
    }

    @Test
    void confirmReturnsNotFoundForAnUnknownBooking() {
        UUID id = UUID.randomUUID();
        when(repository.findByIdForUpdate(id)).thenReturn(Optional.empty());
        assertError(HttpStatus.NOT_FOUND, "NOT_FOUND", () -> confirm.execute("tutor-1", id));
    }

    @Test
    void onlyTheTutorOfTheBookingCanConfirm() {
        Booking booking = stored(BookingStatus.PENDING, STARTS);
        assertError(HttpStatus.FORBIDDEN, "FORBIDDEN", () -> confirm.execute("student-1", booking.id()));
        assertError(HttpStatus.FORBIDDEN, "FORBIDDEN", () -> confirm.execute("other-tutor", booking.id()));
        verify(repository, never()).save(any());
    }

    @Test
    void cannotConfirmWhenTheSlotAlreadyHasAConfirmedBooking() {
        Booking booking = stored(BookingStatus.PENDING, STARTS);
        when(repository.existsConfirmedForSlot(booking.slotId())).thenReturn(true);
        assertError(HttpStatus.CONFLICT, "SLOT_TAKEN", () -> confirm.execute("tutor-1", booking.id()));
        verify(repository, never()).save(any());
    }

    @Test
    void aRaceLostAgainstTheUniqueIndexIsReportedAsSlotTaken() {
        Booking booking = stored(BookingStatus.PENDING, STARTS);
        when(repository.save(any(Booking.class))).thenThrow(new DuplicateKeyException("uq_bookings_slot_confirmed"));
        assertError(HttpStatus.CONFLICT, "SLOT_TAKEN", () -> confirm.execute("tutor-1", booking.id()));
        verify(repository, never()).rejectOtherPendingForSlot(any(), any(), anyString(), any());
    }

    @Test
    void onlyPendingBookingsCanBeConfirmed() {
        for (BookingStatus status : BookingStatus.values()) {
            if (status == BookingStatus.PENDING) {
                continue;
            }
            Booking booking = stored(status, STARTS);
            assertError(HttpStatus.CONFLICT, "INVALID_BOOKING_TRANSITION", () -> confirm.execute("tutor-1", booking.id()));
        }
        verify(repository, never()).save(any());
    }

    @Test
    void cannotConfirmOnceTheSessionHasStarted() {
        Booking started = stored(BookingStatus.PENDING, NOW);
        assertError(HttpStatus.CONFLICT, "INVALID_BOOKING_TRANSITION", () -> confirm.execute("tutor-1", started.id()));
    }

    @Test
    void cannotConfirmABookingWhoseSlotWasDeleted() {
        Booking booking = stored(BookingStatus.PENDING, STARTS, null);
        assertError(HttpStatus.CONFLICT, "INVALID_BOOKING_TRANSITION", () -> confirm.execute("tutor-1", booking.id()));
    }

    @Test
    void tutorRejectsAPendingBookingWithATrimmedReason() {
        Booking booking = stored(BookingStatus.PENDING, STARTS);

        BookingResponse response = reject.execute("tutor-1", booking.id(), "  Not available  ");

        assertEquals("REJECTED", response.status());
        org.mockito.ArgumentCaptor<Booking> saved = org.mockito.ArgumentCaptor.forClass(Booking.class);
        verify(repository).save(saved.capture());
        assertEquals("Not available", saved.getValue().cancellationReason());
    }

    @Test
    void rejectReasonIsOptionalAndBlankIsStoredAsNull() {
        Booking booking = stored(BookingStatus.PENDING, STARTS);
        reject.execute("tutor-1", booking.id(), "   ");
        org.mockito.ArgumentCaptor<Booking> saved = org.mockito.ArgumentCaptor.forClass(Booking.class);
        verify(repository).save(saved.capture());
        assertNull(saved.getValue().cancellationReason());
    }

    @Test
    void rejectAcceptsFiveHundredCharactersButNotMore() {
        Booking booking = stored(BookingStatus.PENDING, STARTS);
        assertEquals("REJECTED", reject.execute("tutor-1", booking.id(), "x".repeat(500)).status());
        assertError(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", () -> reject.execute("tutor-1", booking.id(), "x".repeat(501)));
    }

    @Test
    void onlyTheTutorOfTheBookingCanReject() {
        Booking booking = stored(BookingStatus.PENDING, STARTS);
        assertError(HttpStatus.FORBIDDEN, "FORBIDDEN", () -> reject.execute("student-1", booking.id(), null));
        assertError(HttpStatus.FORBIDDEN, "FORBIDDEN", () -> reject.execute("other-tutor", booking.id(), null));
        verify(repository, never()).save(any());
    }

    @Test
    void rejectReturnsNotFoundForAnUnknownBooking() {
        UUID id = UUID.randomUUID();
        when(repository.findByIdForUpdate(id)).thenReturn(Optional.empty());
        assertError(HttpStatus.NOT_FOUND, "NOT_FOUND", () -> reject.execute("tutor-1", id, null));
    }

    @Test
    void onlyPendingBookingsThatHaveNotStartedCanBeRejected() {
        for (BookingStatus status : BookingStatus.values()) {
            if (status == BookingStatus.PENDING) {
                continue;
            }
            Booking booking = stored(status, STARTS);
            assertError(HttpStatus.CONFLICT, "INVALID_BOOKING_TRANSITION", () -> reject.execute("tutor-1", booking.id(), null));
        }
        Booking started = stored(BookingStatus.PENDING, NOW.minusSeconds(1));
        assertError(HttpStatus.CONFLICT, "INVALID_BOOKING_TRANSITION", () -> reject.execute("tutor-1", started.id(), null));
        verify(repository, never()).save(any());
    }

    private Booking stored(BookingStatus status, Instant startsAt) {
        return stored(status, startsAt, UUID.randomUUID());
    }

    private Booking stored(BookingStatus status, Instant startsAt, UUID slotId) {
        Booking booking = new Booking(UUID.randomUUID(), UUID.randomUUID(), slotId,
                "student-1", "tutor-1", startsAt, startsAt.plusSeconds(3600), status, null, 0, null, null, null,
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
