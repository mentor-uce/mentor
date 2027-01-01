package com.mentor.services.application;

import com.mentor.services.domain.ServiceModality;
import com.mentor.services.domain.ServiceStatus;
import com.mentor.services.domain.TutorService;
import java.time.Instant;
import java.util.UUID;

public record ServiceResponse(
        UUID id,
        TutorSummary tutor,
        String title,
        String subject,
        String description,
        ServiceModality modality,
        String meetingPoint,
        String currency,
        int hourlyPriceCents,
        int sessionPriceCents,
        int durationMinutes,
        ServiceStatus status,
        Instant nextAvailableSlotAt,
        int freeSlotCount,
        Instant createdAt,
        Instant updatedAt
) {
    public record TutorSummary(String id, String fullName) { }

    public static ServiceResponse from(TutorService service) {
        return from(service, service.tutorKeycloakId(), null, 0);
    }

    public static ServiceResponse from(
            TutorService service,
            String tutorFullName,
            Instant nextAvailableSlotAt,
            int freeSlotCount
    ) {
        return from(service, tutorFullName, nextAvailableSlotAt, freeSlotCount, true);
    }

    public static ServiceResponse from(
            TutorService service,
            String tutorFullName,
            Instant nextAvailableSlotAt,
            int freeSlotCount,
            boolean showMeetingPoint
    ) {
        String resolvedName = (tutorFullName == null || tutorFullName.isBlank())
                ? service.tutorKeycloakId()
                : tutorFullName;

        return new ServiceResponse(
                service.id(),
                new TutorSummary(service.tutorKeycloakId(), resolvedName),
                service.title(),
                service.subject(),
                service.description(),
                service.modality(),
                showMeetingPoint ? service.meetingPoint() : null,
                "USD",
                service.hourlyPriceCents(),
                service.calculateSessionPriceCents(),
                service.durationMinutes(),
                service.status(),
                nextAvailableSlotAt,
                freeSlotCount,
                service.createdAt(),
                service.updatedAt()
        );
    }
}