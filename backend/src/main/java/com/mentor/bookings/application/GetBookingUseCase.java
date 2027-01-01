package com.mentor.bookings.application;

import com.mentor.bookings.domain.Booking;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Service;
import org.springframework.web.ErrorResponseException;

@Service
public class GetBookingUseCase {

    private final BookingRepository repository;

    public GetBookingUseCase(BookingRepository repository) {
        this.repository = repository;
    }

    public BookingResponse execute(String actorKeycloakId, UUID bookingId) {
        Booking booking = repository.findById(bookingId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Not found", "Booking not found", "NOT_FOUND"));

        if (booking.participantRole(actorKeycloakId) == null) {
            throw error(HttpStatus.FORBIDDEN, "Forbidden",
                    "Only the student or the tutor can view this booking", "FORBIDDEN");
        }
        return BookingResponse.from(booking);
    }

    private static ErrorResponseException error(HttpStatus status, String title, String detail, String code) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setTitle(title);
        problem.setProperty("code", code);
        return new ErrorResponseException(status, problem, null);
    }
}
