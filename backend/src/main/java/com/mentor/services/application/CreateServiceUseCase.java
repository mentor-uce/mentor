package com.mentor.services.application;

import com.mentor.services.domain.ServiceModality;
import com.mentor.services.domain.TutorService;
import com.mentor.shared.infrastructure.PublicSettingsProperties;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Service;
import org.springframework.web.ErrorResponseException;

@Service
public class CreateServiceUseCase {

    private final ServiceRepository repository;
    private final PublicSettingsProperties publicSettings;
    private final Clock clock;

    public CreateServiceUseCase(
            ServiceRepository repository,
            PublicSettingsProperties publicSettings,
            Clock clock
    ) {
        this.repository = repository;
        this.publicSettings = publicSettings;
        this.clock = clock;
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
            TutorService created = TutorService.create(
                    actorKeycloakId,
                    title,
                    subject,
                    description,
                    modality,
                    meetingPoint,
                    hourlyPriceCents,
                    durationMinutes,
                    now
            );
            return ServiceResponse.from(repository.save(created));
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
        if (hourlyPriceCents > publicSettings.maxHourlyPriceCents()) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.BAD_REQUEST,
                    "hourlyPriceCents exceeds maximum allowed limit of " + publicSettings.maxHourlyPriceCents()
            );
            problem.setTitle("Invalid service price");
            problem.setProperty("code", "MAX_HOURLY_PRICE_EXCEEDED");
            throw new ErrorResponseException(HttpStatus.BAD_REQUEST, problem, null);
        }
    }
}