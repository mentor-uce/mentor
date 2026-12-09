package com.mentor.services.application;

import com.mentor.services.domain.ServiceModality;
import com.mentor.services.domain.TutorService;
import com.mentor.shared.infrastructure.PublicSettingsProperties;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Service;
import org.springframework.web.ErrorResponseException;

@Service
public class UpdateServiceUseCase {

    private final ServiceRepository repository;
    private final PublicSettingsProperties publicSettings;
    private final Clock clock;

    public UpdateServiceUseCase(
            ServiceRepository repository,
            PublicSettingsProperties publicSettings,
            Clock clock
    ) {
        this.repository = repository;
        this.publicSettings = publicSettings;
        this.clock = clock;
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
            int durationMinutes,
            Boolean active
    ) {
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

        try {
            Instant now = Instant.now(clock);
            boolean nextActive = active != null ? active : service.active();
            service.updateDetails(
                    title,
                    subject,
                    description,
                    modality,
                    meetingPoint,
                    hourlyPriceCents,
                    durationMinutes,
                    nextActive,
                    now
            );
            return ServiceResponse.from(repository.save(service));
        } catch (IllegalArgumentException ex) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, ex.getMessage());
            problem.setTitle("Invalid service data");
            problem.setProperty("code", "INVALID_SERVICE_REQUEST");
            throw new ErrorResponseException(HttpStatus.BAD_REQUEST, problem, ex);
        }
    }
}