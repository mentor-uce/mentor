package com.mentor.services.application;

import com.mentor.services.domain.ServiceModality;
import com.mentor.services.domain.TutorService;
import java.time.Instant;
import java.util.UUID;

public record ServiceResponse(
        UUID id,
        String tutorKeycloakId,
        String title,
        String subject,
        String description,
        ServiceModality modality,
        String meetingPoint,
        int hourlyPriceCents,
        int sessionPriceCents,
        int durationMinutes,
        boolean active,
        Instant createdAt,
        Instant updatedAt
) {
    public static ServiceResponse from(TutorService service) {
        return new ServiceResponse(
                service.id(),
                service.tutorKeycloakId(),
                service.title(),
                service.subject(),
                service.description(),
                service.modality(),
                service.meetingPoint(),
                service.hourlyPriceCents(),
                service.calculateSessionPriceCents(),
                service.durationMinutes(),
                service.active(),
                service.createdAt(),
                service.updatedAt()
        );
    }
}