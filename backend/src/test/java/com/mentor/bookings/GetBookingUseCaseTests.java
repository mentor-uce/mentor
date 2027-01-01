package com.mentor.bookings;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.mentor.bookings.application.BookingRepository;
import com.mentor.bookings.application.BookingResponse;
import com.mentor.bookings.application.GetBookingUseCase;
import com.mentor.bookings.domain.Booking;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.ErrorResponseException;

class GetBookingUseCaseTests {

    private BookingRepository repository;
    private GetBookingUseCase useCase;

    @BeforeEach
    void setUp() {
        repository = mock(BookingRepository.class);
        useCase = new GetBookingUseCase(repository);
    }

    @Test
    void bothParticipantsCanReadTheBooking() {
        Booking booking = stored();

        BookingResponse asStudent = useCase.execute("student-1", booking.id());
        BookingResponse asTutor = useCase.execute("tutor-1", booking.id());

        assertEquals(booking.id(), asStudent.id());
        assertEquals("PENDING", asStudent.status());
        assertEquals(asStudent, asTutor);
    }

    @Test
    void anyoneElseIsForbidden() {
        Booking booking = stored();

        assertError(() -> useCase.execute("stranger", booking.id()), HttpStatus.FORBIDDEN, "FORBIDDEN");
    }

    @Test
    void anUnknownBookingIsNotFound() {
        UUID unknown = UUID.randomUUID();
        when(repository.findById(unknown)).thenReturn(Optional.empty());

        assertError(() -> useCase.execute("student-1", unknown), HttpStatus.NOT_FOUND, "NOT_FOUND");
    }

    private Booking stored() {
        Booking booking = Booking.requestFree(UUID.randomUUID(), UUID.randomUUID(), "student-1", "tutor-1",
                Instant.parse("2026-12-11T15:00:00Z"), Instant.parse("2026-12-11T16:00:00Z"), null,
                Instant.parse("2026-12-10T10:00:00Z"));
        when(repository.findById(booking.id())).thenReturn(Optional.of(booking));
        return booking;
    }

    private static void assertError(
            org.junit.jupiter.api.function.Executable call, HttpStatus status, String code
    ) {
        ErrorResponseException ex = assertThrows(ErrorResponseException.class, call);
        assertEquals(status, ex.getStatusCode());
        assertEquals(code, ex.getBody().getProperties().get("code"));
    }
}
