package com.mentor.services.application;

import com.mentor.services.domain.ServiceModality;
import com.mentor.services.domain.ServiceStatus;
import com.mentor.services.domain.TutorService;
import com.mentor.shared.infrastructure.PublicSettingsProperties;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.web.ErrorResponseException;

@Service
public class UpdateServiceUseCase {

    private final ServiceRepository repository;
    private final PublicSettingsProperties publicSettings;
    private final Clock clock;
    private final JdbcClient jdbcClient;

    public UpdateServiceUseCase(
            ServiceRepository repository,
            PublicSettingsProperties publicSettings,
            Clock clock,
            JdbcClient jdbcClient
    ) {
        this.repository = repository;
        this.publicSettings = publicSettings;
        this.clock = clock;
        this.jdbcClient = jdbcClient;
    }

    public ServiceResponse execute(
            UUID serviceId,
            String actorKeycloakId,
            String title,
            String subject,
            String description,
            ServiceModality modality,
            String meetingPoint,
            int hourlyPriceCents,
            int durationMinutes
    ) {
        return execute(
                serviceId,
                actorKeycloakId,
                null,
                title,
                subject,
                description,
                modality,
                meetingPoint,
                hourlyPriceCents,
                durationMinutes
        );
    }

    public ServiceResponse execute(
            UUID serviceId,
            String actorKeycloakId,
            String fallbackTutorName,
            String title,
            String subject,
            String description,
            ServiceModality modality,
            String meetingPoint,
            int hourlyPriceCents,
            int durationMinutes
    ) {
        TutorService service = findOwnedService(serviceId, actorKeycloakId);

        if (hasSchedules(serviceId)) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.CONFLICT,
                    "Cannot update service because it already has scheduled slots"
            );
            problem.setTitle("Service conflict");
            problem.setProperty("code", "SERVICE_HAS_SCHEDULES");
            throw new ErrorResponseException(HttpStatus.CONFLICT, problem, null);
        }

        if (!publicSettings.paidBookingsEnabled() && hourlyPriceCents > 0) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.BAD_REQUEST,
                    "Paid bookings are currently disabled; hourlyPriceCents must be 0"
            );
            problem.setTitle("Invalid service price");
            problem.setProperty("code", "PAID_BOOKINGS_DISABLED");
            throw new ErrorResponseException(HttpStatus.BAD_REQUEST, problem, null);
        }

        Integer maxCap = publicSettings.maxHourlyPriceCents();
        if (maxCap != null && hourlyPriceCents > maxCap) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.BAD_REQUEST,
                    "hourlyPriceCents exceeds maximum allowed limit of " + maxCap
            );
            problem.setTitle("Invalid service price");
            problem.setProperty("code", "PRICE_ABOVE_CAP");
            throw new ErrorResponseException(HttpStatus.BAD_REQUEST, problem, null);
        }

        try {
            Instant now = Instant.now(clock);
            String normalizedMeetingPoint = modality == ServiceModality.VIRTUAL ? null : meetingPoint;
            service.updateDetails(
                    title,
                    subject,
                    description,
                    modality,
                    normalizedMeetingPoint,
                    hourlyPriceCents,
                    durationMinutes,
                    service.active(),
                    now
            );
            TutorService saved = repository.save(service);
            return toResponse(saved, fallbackTutorName, now);
        } catch (IllegalArgumentException ex) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, ex.getMessage());
            problem.setTitle("Invalid service data");
            problem.setProperty("code", "INVALID_SERVICE_REQUEST");
            throw new ErrorResponseException(HttpStatus.BAD_REQUEST, problem, ex);
        }
    }

    /** Publishes (ACTIVE) or pauses (PAUSED) a service. Unlike an edit, it is allowed when the service has slots. */
    public ServiceResponse changeStatus(
            UUID serviceId,
            String actorKeycloakId,
            String fallbackTutorName,
            ServiceStatus status
    ) {
        TutorService service = findOwnedService(serviceId, actorKeycloakId);
        Instant now = Instant.now(clock);
        service.changeStatus(status, now);
        return toResponse(repository.save(service), fallbackTutorName, now);
    }

    private TutorService findOwnedService(UUID serviceId, String actorKeycloakId) {
        TutorService service = repository.findById(serviceId)
                .orElseThrow(() -> {
                    ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                            HttpStatus.NOT_FOUND,
                            "Service not found"
                    );
                    problem.setTitle("Not found");
                    problem.setProperty("code", "SERVICE_NOT_FOUND");
                    return new ErrorResponseException(HttpStatus.NOT_FOUND, problem, null);
                });

        if (!service.tutorKeycloakId().equals(actorKeycloakId)) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.FORBIDDEN,
                    "Only the service owner can update this service"
            );
            problem.setTitle("Forbidden");
            problem.setProperty("code", "NOT_SERVICE_OWNER");
            throw new ErrorResponseException(HttpStatus.FORBIDDEN, problem, null);
        }

        return service;
    }

    private ServiceResponse toResponse(TutorService service, String fallbackTutorName, Instant now) {
        String tutorFullName = resolveTutorFullName(service.tutorKeycloakId(), fallbackTutorName);
        int freeSlotCount = countFreeSlots(service.id(), now);
        Instant nextSlot = findNextAvailableSlotAt(service.id(), now).orElse(null);
        return ServiceResponse.from(service, tutorFullName, nextSlot, freeSlotCount);
    }

    private boolean hasSchedules(UUID serviceId) {
        try {
            Integer count = jdbcClient.sql("SELECT COUNT(*) FROM tutor_schedules WHERE service_id = :serviceId")
                    .param("serviceId", serviceId)
                    .query(Integer.class)
                    .optional()
                    .orElse(0);
            return count > 0;
        } catch (BadSqlGrammarException ignored) {
            return false;
        }
    }

    private String resolveTutorFullName(String tutorKeycloakId, String fallbackTutorName) {
        String safeFallback = (fallbackTutorName != null && !fallbackTutorName.isBlank())
                ? fallbackTutorName.trim()
                : tutorKeycloakId;
        try {
            return jdbcClient.sql("SELECT full_name FROM mentor_users WHERE keycloak_id = :id")
                    .param("id", tutorKeycloakId)
                    .query(String.class)
                    .optional()
                    .filter(name -> !name.isBlank())
                    .orElse(safeFallback);
        } catch (BadSqlGrammarException ignored) {
            return safeFallback;
        }
    }

    private int countFreeSlots(UUID serviceId, Instant now) {
        try {
            return jdbcClient.sql("""
                    SELECT COUNT(*)
                    FROM tutor_schedules
                    WHERE service_id = :serviceId
                      AND active = TRUE
                      AND start_at >= :now
                    """)
                    .param("serviceId", serviceId)
                    .param("now", Timestamp.from(now))
                    .query(Integer.class)
                    .optional()
                    .orElse(0);
        } catch (BadSqlGrammarException ignored) {
            return 0;
        }
    }

    private Optional<Instant> findNextAvailableSlotAt(UUID serviceId, Instant now) {
        try {
            return jdbcClient.sql("""
                    SELECT MIN(start_at)
                    FROM tutor_schedules
                    WHERE service_id = :serviceId
                      AND active = TRUE
                      AND start_at >= :now
                    """)
                    .param("serviceId", serviceId)
                    .param("now", Timestamp.from(now))
                    .query(Timestamp.class)
                    .optional()
                    .map(Timestamp::toInstant);
        } catch (BadSqlGrammarException ignored) {
            return Optional.empty();
        }
    }
}