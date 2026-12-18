package com.mentor.services.application;

import com.mentor.services.domain.ServiceModality;
import com.mentor.services.domain.TutorService;
import com.mentor.shared.infrastructure.PublicSettingsProperties;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.web.ErrorResponseException;

@Service
public class CreateServiceUseCase {

    private final ServiceRepository repository;
    private final PublicSettingsProperties publicSettings;
    private final Clock clock;
    private final JdbcClient jdbcClient;

    public CreateServiceUseCase(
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
            String actorKeycloakId,
            List<String> roles,
            String title,
            String subject,
            String description,
            ServiceModality modality,
            String meetingPoint,
            int hourlyPriceCents,
            int durationMinutes
    ) {
        return execute(
                actorKeycloakId,
                null,
                roles,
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
            String actorKeycloakId,
            String fallbackTutorName,
            List<String> roles,
            String title,
            String subject,
            String description,
            ServiceModality modality,
            String meetingPoint,
            int hourlyPriceCents,
            int durationMinutes
    ) {
        if (!roles.contains("TUTOR")) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.FORBIDDEN,
                    "Only users with TUTOR role can create services"
            );
            problem.setTitle("Forbidden");
            problem.setProperty("code", "TUTOR_ROLE_REQUIRED");
            throw new ErrorResponseException(HttpStatus.FORBIDDEN, problem, null);
        }

        validatePriceRules(hourlyPriceCents);

        try {
            Instant now = Instant.now(clock);
            String normalizedMeetingPoint = modality == ServiceModality.VIRTUAL ? null : meetingPoint;
            TutorService created = TutorService.create(
                    actorKeycloakId,
                    title,
                    subject,
                    description,
                    modality,
                    normalizedMeetingPoint,
                    hourlyPriceCents,
                    durationMinutes,
                    now
            );
            TutorService saved = repository.save(created);
            String tutorFullName = resolveTutorFullName(saved.tutorKeycloakId(), fallbackTutorName);
            return ServiceResponse.from(saved, tutorFullName, null, 0);
        } catch (IllegalArgumentException ex) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, ex.getMessage());
            problem.setTitle("Invalid service data");
            problem.setProperty("code", "INVALID_SERVICE_REQUEST");
            throw new ErrorResponseException(HttpStatus.BAD_REQUEST, problem, ex);
        }
    }

    private void validatePriceRules(int hourlyPriceCents) {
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
}