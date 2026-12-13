package com.mentor.bookings.application;

import com.mentor.bookings.domain.Booking;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record BookingResponse(
        UUID id,
        UUID serviceId,
        UUID slotId,
        String studentKeycloakId,
        String tutorKeycloakId,
        Instant startsAt,
        Instant endsAt,
        String status,
        String note,
        int agreedPriceCents,
        boolean paymentRequired,
        List<String> allowedActions,
        String reasonCode,
        String cancellationActor,
        Instant createdAt,
        Instant updatedAt
) {
    public static BookingResponse from(Booking booking) {
        return new BookingResponse(
                booking.id(),
                booking.serviceId(),
                booking.slotId(),
                booking.studentKeycloakId(),
                booking.tutorKeycloakId(),
                booking.startsAt(),
                booking.endsAt(),
                booking.status().name(),
                booking.note(),
                booking.agreedPriceCents(),
                booking.paymentRequired(),
                booking.allowedActions(),
                booking.reasonCode(),
                booking.cancellationActor(),
                booking.createdAt(),
                booking.updatedAt()
        );
    }
}
