package com.mentor.bookings;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mentor.bookings.application.BookingRepository;
import com.mentor.bookings.application.BookingResponse;
import com.mentor.bookings.application.GetMyBookingsUseCase;
import com.mentor.bookings.domain.Booking;
import com.mentor.bookings.domain.BookingStatus;
import com.mentor.services.application.PageDto;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.ErrorResponseException;

class GetMyBookingsUseCaseTests {

    private BookingRepository repository;
    private GetMyBookingsUseCase useCase;

    @BeforeEach
    void setUp() {
        repository = mock(BookingRepository.class);
        useCase = new GetMyBookingsUseCase(repository);
    }

    @Test
    void defaultsToStudentRoleWhenTheAccountHasStudent() {
        when(repository.countByParticipant("user-1", false, null)).thenReturn(1L);
        when(repository.findByParticipant("user-1", false, null, 20, 0)).thenReturn(List.of(booking()));

        PageDto<BookingResponse> page = useCase.execute("user-1", List.of("STUDENT", "TUTOR"), null, null, 0, 20);

        assertEquals(1, page.content().size());
        verify(repository).countByParticipant("user-1", false, null);
    }

    @Test
    void defaultsToTutorOnlyWhenTheAccountHasNoStudentRole() {
        when(repository.countByParticipant("tutor-1", true, null)).thenReturn(0L);

        useCase.execute("tutor-1", List.of("TUTOR"), null, null, 0, 20);

        verify(repository).countByParticipant("tutor-1", true, null);
    }

    @Test
    void explicitTutorRoleIsHonouredForAccountsWithBothRoles() {
        useCase.execute("user-1", List.of("STUDENT", "TUTOR"), "tutor", null, 0, 20);
        verify(repository).countByParticipant("user-1", true, null);
    }

    @Test
    void forbidsARoleTheAccountDoesNotHave() {
        ErrorResponseException ex = assertThrows(ErrorResponseException.class,
                () -> useCase.execute("student-1", List.of("STUDENT"), "TUTOR", null, 0, 20));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        assertEquals("FORBIDDEN", ex.getBody().getProperties().get("code"));
        verify(repository, never()).findByParticipant(any(), anyBoolean(), any(), anyInt(), anyInt());
    }

    @Test
    void forbidsAccountsWithoutStudentOrTutorRole() {
        ErrorResponseException ex = assertThrows(ErrorResponseException.class,
                () -> useCase.execute("admin-1", List.of("ADMIN"), null, null, 0, 20));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    void rejectsUnknownRoleAndUnknownStatus() {
        assertValidation(() -> useCase.execute("u", List.of("STUDENT"), "BOSS", null, 0, 20));
        assertValidation(() -> useCase.execute("u", List.of("STUDENT"), null, "DONE", 0, 20));
    }

    @Test
    void acceptsEveryStatusInTheContractCaseInsensitively() {
        for (BookingStatus status : BookingStatus.values()) {
            useCase.execute("u", List.of("STUDENT"), null, status.name().toLowerCase(), 0, 20);
            verify(repository).countByParticipant("u", false, status);
        }
    }

    @Test
    void rejectsInvalidPagination() {
        assertValidation(() -> useCase.execute("u", List.of("STUDENT"), null, null, -1, 20));
        assertValidation(() -> useCase.execute("u", List.of("STUDENT"), null, null, 0, 0));
        assertValidation(() -> useCase.execute("u", List.of("STUDENT"), null, null, 0, 101));
        verify(repository, never()).countByParticipant(any(), anyBoolean(), any());
    }

    @Test
    void buildsPageMetadata() {
        when(repository.countByParticipant("u", false, null)).thenReturn(45L);
        when(repository.findByParticipant(eq("u"), eq(false), eq(null), eq(20), eq(20))).thenReturn(List.of(booking()));

        PageDto<BookingResponse> page = useCase.execute("u", List.of("STUDENT"), null, null, 1, 20);

        assertEquals(1, page.page());
        assertEquals(20, page.size());
        assertEquals(45, page.totalElements());
        assertEquals(3, page.totalPages());
        assertFalse(page.first());
        assertFalse(page.last());
    }

    @Test
    void emptyResultIsFirstAndLast() {
        when(repository.countByParticipant("u", false, null)).thenReturn(0L);

        PageDto<BookingResponse> page = useCase.execute("u", List.of("STUDENT"), null, null, 0, 20);

        assertTrue(page.content().isEmpty());
        assertEquals(0, page.totalPages());
        assertTrue(page.first());
        assertTrue(page.last());
    }

    private static void assertValidation(org.junit.jupiter.api.function.Executable call) {
        ErrorResponseException ex = assertThrows(ErrorResponseException.class, call);
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertEquals("VALIDATION_ERROR", ex.getBody().getProperties().get("code"));
    }

    private static Booking booking() {
        Instant now = Instant.parse("2026-12-10T10:00:00Z");
        return Booking.requestFree(UUID.randomUUID(), UUID.randomUUID(), "user-1", "tutor-1",
                Instant.parse("2026-12-11T15:00:00Z"), Instant.parse("2026-12-11T16:00:00Z"), null, now);
    }
}
