package com.mentor.bookings;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mentor.bookings.application.BookingRepository;
import com.mentor.bookings.application.BookingResponse;
import com.mentor.bookings.application.CreateBookingUseCase;
import com.mentor.bookings.domain.Booking;
import com.mentor.schedules.application.ScheduleRepository;
import com.mentor.schedules.domain.ScheduleSlot;
import com.mentor.services.application.ServiceRepository;
import com.mentor.services.domain.ServiceModality;
import com.mentor.services.domain.TutorService;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.web.ErrorResponseException;

class CreateBookingUseCaseTests {

    private static final Instant NOW = Instant.parse("2026-12-10T10:00:00Z");
    private static final Instant SLOT_START = Instant.parse("2026-12-11T15:00:00Z");
    private static final Instant SLOT_END = Instant.parse("2026-12-11T16:00:00Z");

    private BookingRepository bookings;
    private ServiceRepository services;
    private ScheduleRepository schedules;
    private CreateBookingUseCase useCase;

    private UUID serviceId;
    private UUID slotId;
    private UUID key;

    @BeforeEach
    void setUp() {
        bookings = mock(BookingRepository.class);
        services = mock(ServiceRepository.class);
        schedules = mock(ScheduleRepository.class);
        useCase = new CreateBookingUseCase(bookings, services, schedules, Clock.fixed(NOW, ZoneOffset.UTC));

        serviceId = UUID.randomUUID();
        slotId = UUID.randomUUID();
        key = UUID.randomUUID();

        when(bookings.claimIdempotencyKey(any(), any(), any(), any())).thenReturn(true);
        when(bookings.save(any(Booking.class))).thenAnswer(inv -> inv.getArgument(0));
        when(services.findById(serviceId)).thenReturn(Optional.of(service(0, true, 60)));
        when(schedules.findById(slotId)).thenReturn(Optional.of(slot(serviceId, true, SLOT_START, SLOT_END)));
    }

    @Test
    void createsPendingFreeBookingWithCancelAction() {
        BookingResponse response = create("student-1", key.toString(), "  Need help  ");

        assertEquals("PENDING", response.status());
        assertEquals(0, response.agreedPriceCents());
        assertFalse(response.paymentRequired());
        assertEquals(List.of("CANCEL"), response.allowedActions());
        assertEquals("student-1", response.studentKeycloakId());
        assertEquals("tutor-1", response.tutorKeycloakId());
        assertEquals(SLOT_START, response.startsAt());
        assertEquals(SLOT_END, response.endsAt());
        assertEquals("Need help", response.note());
        verify(bookings).attachBookingToIdempotencyKey("student-1", key, response.id());
    }

    @Test
    void checksThatTheSlotIsNotAlreadyConfirmed() {
        create("student-1", key.toString(), null);
        verify(bookings).existsConfirmedForSlot(slotId);
    }

    @Test
    void requiresIdempotencyKeyHeader() {
        assertError(HttpStatus.BAD_REQUEST, "IDEMPOTENCY_KEY_REQUIRED", () -> create("student-1", null, null));
        assertError(HttpStatus.BAD_REQUEST, "IDEMPOTENCY_KEY_REQUIRED", () -> create("student-1", "  ", null));
        verify(bookings, never()).save(any());
    }

    @Test
    void rejectsIdempotencyKeyThatIsNotUuid() {
        assertError(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", () -> create("student-1", "not-a-uuid", null));
    }

    @Test
    void onlyStudentsCanBook() {
        assertError(HttpStatus.FORBIDDEN, "FORBIDDEN", () ->
                useCase.execute("tutor-9", List.of("TUTOR"), key.toString(), serviceId, slotId, null));
        verify(bookings, never()).save(any());
    }

    @Test
    void validatesRequiredIdsAndNoteLength() {
        assertError(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", () ->
                useCase.execute("student-1", List.of("STUDENT"), key.toString(), null, slotId, null));
        assertError(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", () ->
                useCase.execute("student-1", List.of("STUDENT"), key.toString(), serviceId, null, null));
        assertError(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", () -> create("student-1", key.toString(), "x".repeat(501)));
        verify(bookings, never()).claimIdempotencyKey(any(), any(), any(), any());
    }

    @Test
    void acceptsNoteOfExactlyFiveHundredCharacters() {
        BookingResponse response = create("student-1", key.toString(), "x".repeat(500));
        assertEquals(500, response.note().length());
    }

    @Test
    void returnsNotFoundWhenServiceDoesNotExist() {
        when(services.findById(serviceId)).thenReturn(Optional.empty());
        assertError(HttpStatus.NOT_FOUND, "NOT_FOUND", () -> create("student-1", key.toString(), null));
    }

    @Test
    void returnsNotFoundWhenSlotDoesNotExistOrIsInactive() {
        when(schedules.findById(slotId)).thenReturn(Optional.empty());
        assertError(HttpStatus.NOT_FOUND, "NOT_FOUND", () -> create("student-1", key.toString(), null));

        when(schedules.findById(slotId)).thenReturn(Optional.of(slot(serviceId, false, SLOT_START, SLOT_END)));
        assertError(HttpStatus.NOT_FOUND, "NOT_FOUND", () -> create("student-1", key.toString(), null));
    }

    @Test
    void cannotBookOwnService() {
        assertError(HttpStatus.FORBIDDEN, "CANNOT_BOOK_OWN_SERVICE", () -> create("tutor-1", key.toString(), null));
        verify(bookings, never()).save(any());
    }

    @Test
    void rejectsInactiveService() {
        when(services.findById(serviceId)).thenReturn(Optional.of(service(0, false, 60)));
        assertError(HttpStatus.BAD_REQUEST, "SERVICE_NOT_AVAILABLE", () -> create("student-1", key.toString(), null));
    }

    @Test
    void rejectsPaidServicesWhilePaymentsAreDisabled() {
        when(services.findById(serviceId)).thenReturn(Optional.of(service(2000, true, 60)));
        assertError(HttpStatus.BAD_REQUEST, "PAID_BOOKINGS_DISABLED", () -> create("student-1", key.toString(), null));
    }

    @Test
    void rejectsSlotFromAnotherService() {
        when(schedules.findById(slotId)).thenReturn(Optional.of(slot(UUID.randomUUID(), true, SLOT_START, SLOT_END)));
        assertError(HttpStatus.BAD_REQUEST, "SLOT_SERVICE_MISMATCH", () -> create("student-1", key.toString(), null));
    }

    @Test
    void rejectsSlotWhoseDurationDiffersFromTheService() {
        when(schedules.findById(slotId)).thenReturn(Optional.of(
                slot(serviceId, true, SLOT_START, SLOT_START.plusSeconds(30 * 60))));
        assertError(HttpStatus.BAD_REQUEST, "SLOT_DURATION_MISMATCH", () -> create("student-1", key.toString(), null));
    }

    @Test
    void rejectsSlotThatAlreadyStarted() {
        Instant past = NOW.minusSeconds(3600);
        when(schedules.findById(slotId)).thenReturn(Optional.of(slot(serviceId, true, past, past.plusSeconds(3600))));
        assertError(HttpStatus.BAD_REQUEST, "SLOT_IN_PAST", () -> create("student-1", key.toString(), null));
    }

    @Test
    void rejectsSlotAlreadyConfirmedForAnotherBooking() {
        when(bookings.existsConfirmedForSlot(slotId)).thenReturn(true);
        assertError(HttpStatus.CONFLICT, "SLOT_TAKEN", () -> create("student-1", key.toString(), null));
        verify(bookings, never()).save(any());
    }

    @Test
    void rejectsSecondActiveBookingOfTheSameStudentForTheSlot() {
        when(bookings.existsActiveForStudentAndSlot("student-1", slotId)).thenReturn(true);
        assertError(HttpStatus.CONFLICT, "DUPLICATE_BOOKING", () -> create("student-1", key.toString(), null));
    }

    @Test
    void aConcurrentDuplicateCaughtByTheUniqueIndexIsReportedAsDuplicateBooking() {
        when(bookings.save(any(Booking.class))).thenThrow(new DuplicateKeyException("uq_bookings_student_slot_active"));
        assertError(HttpStatus.CONFLICT, "DUPLICATE_BOOKING", () -> create("student-1", key.toString(), null));
        verify(bookings, never()).attachBookingToIdempotencyKey(any(), any(), any());
    }

    @Test
    void pendingRequestsFromOtherStudentsDoNotBlockTheSlot() {
        when(bookings.existsConfirmedForSlot(slotId)).thenReturn(false);
        BookingResponse response = create("student-2", key.toString(), null);
        assertEquals("PENDING", response.status());
    }

    @Test
    void replayWithSameKeyAndPayloadReturnsTheSameBookingWithoutCreatingAnother() {
        BookingResponse first = create("student-1", key.toString(), "hello");
        ArgCapture capture = captureHash();

        when(bookings.claimIdempotencyKey(eq("student-1"), eq(key), any(), any())).thenReturn(false);
        when(bookings.findIdempotencyRecord("student-1", key))
                .thenReturn(Optional.of(new BookingRepository.IdempotencyRecord(capture.hash, first.id())));
        when(bookings.findById(first.id())).thenReturn(Optional.of(capture.booking));

        BookingResponse second = create("student-1", key.toString(), "hello");

        assertEquals(first.id(), second.id());
        verify(bookings, org.mockito.Mockito.times(1)).save(any(Booking.class));
    }

    @Test
    void sameKeyWithDifferentPayloadIsRejected() {
        when(bookings.claimIdempotencyKey(eq("student-1"), eq(key), any(), any())).thenReturn(false);
        when(bookings.findIdempotencyRecord("student-1", key))
                .thenReturn(Optional.of(new BookingRepository.IdempotencyRecord("another-hash", UUID.randomUUID())));

        assertError(HttpStatus.CONFLICT, "IDEMPOTENCY_KEY_REUSED", () -> create("student-1", key.toString(), "hello"));
        verify(bookings, never()).save(any());
    }

    @Test
    void sameKeyStillBeingProcessedReturnsRequestInProgress() {
        create("student-1", key.toString(), "hello");
        ArgCapture capture = captureHash();

        when(bookings.claimIdempotencyKey(eq("student-1"), eq(key), any(), any())).thenReturn(false);
        when(bookings.findIdempotencyRecord("student-1", key))
                .thenReturn(Optional.of(new BookingRepository.IdempotencyRecord(capture.hash, null)));

        assertError(HttpStatus.CONFLICT, "REQUEST_IN_PROGRESS", () -> create("student-1", key.toString(), "hello"));
    }

    private record ArgCapture(String hash, Booking booking) { }

    private ArgCapture captureHash() {
        org.mockito.ArgumentCaptor<String> hash = org.mockito.ArgumentCaptor.forClass(String.class);
        org.mockito.ArgumentCaptor<Booking> booking = org.mockito.ArgumentCaptor.forClass(Booking.class);
        verify(bookings).claimIdempotencyKey(eq("student-1"), eq(key), hash.capture(), any());
        verify(bookings).save(booking.capture());
        return new ArgCapture(hash.getValue(), booking.getValue());
    }

    private BookingResponse create(String actor, String keyHeader, String note) {
        return useCase.execute(actor, List.of("STUDENT"), keyHeader, serviceId, slotId, note);
    }

    private static void assertError(HttpStatus status, String code, org.junit.jupiter.api.function.Executable call) {
        ErrorResponseException ex = assertThrows(ErrorResponseException.class, call);
        assertEquals(status, ex.getStatusCode());
        assertEquals(code, ex.getBody().getProperties().get("code"));
    }

    private TutorService service(int hourlyPriceCents, boolean active, int durationMinutes) {
        return new TutorService(
                serviceId,
                "tutor-1",
                "Cálculo Diferencial - Tutorías",
                "Cálculo",
                "Sesión práctica de resolución de ejercicios para estudiantes.",
                ServiceModality.VIRTUAL,
                null,
                hourlyPriceCents,
                durationMinutes,
                active,
                Instant.parse("2026-12-09T10:00:00Z"),
                Instant.parse("2026-12-09T10:00:00Z")
        );
    }

    private ScheduleSlot slot(UUID forService, boolean active, Instant start, Instant end) {
        return new ScheduleSlot(slotId, "tutor-1", forService, start, end, active,
                Instant.parse("2026-12-09T10:00:00Z"), Instant.parse("2026-12-09T10:00:00Z"));
    }
}
