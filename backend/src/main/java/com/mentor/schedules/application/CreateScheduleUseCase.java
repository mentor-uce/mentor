package com.mentor.schedules.application;

import com.mentor.schedules.domain.ScheduleSlot;
import com.mentor.services.application.FieldError;
import com.mentor.services.application.ServiceRepository;
import com.mentor.services.domain.TutorService;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Service;
import org.springframework.web.ErrorResponseException;

@Service
public class CreateScheduleUseCase {

    private final ScheduleRepository repository;
    private final ServiceRepository serviceRepository;
    private final Clock clock;

    public CreateScheduleUseCase(
            ScheduleRepository repository,
            ServiceRepository serviceRepository,
            Clock clock
    ) {
        this.repository = repository;
        this.serviceRepository = serviceRepository;
        this.clock = clock;
    }

    public ScheduleResponse execute(
            String actorKeycloakId,
            List<String> roles,
            UUID serviceId,
            Instant startsAt,
            Instant endsAt
    ) {
        if (!roles.contains("TUTOR")) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.FORBIDDEN,
                    "Only users with TUTOR role can create schedules"
            );
            problem.setTitle("Forbidden");
            problem.setProperty("code", "TUTOR_ROLE_REQUIRED");
            throw new ErrorResponseException(HttpStatus.FORBIDDEN, problem, null);
        }

        if (serviceId == null) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.BAD_REQUEST,
                    "serviceId is required"
            );
            problem.setTitle("Validation error");
            problem.setProperty("code", "VALIDATION_ERROR");
            problem.setProperty("fieldErrors", List.of(
                    new FieldError("serviceId", "REQUIRED", "serviceId is required")
            ));
            throw new ErrorResponseException(HttpStatus.BAD_REQUEST, problem, null);
        }

        if (startsAt == null || endsAt == null) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.BAD_REQUEST,
                    "startsAt and endsAt are required"
            );
            problem.setTitle("Invalid schedule slot");
            problem.setProperty("code", "INVALID_SCHEDULE_SLOT");
            throw new ErrorResponseException(HttpStatus.BAD_REQUEST, problem, null);
        }

        Instant now = Instant.now(clock);
        if (startsAt.isBefore(now)) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.BAD_REQUEST,
                    "Schedule startsAt cannot be in the past"
            );
            problem.setTitle("Invalid schedule slot");
            problem.setProperty("code", "SLOT_IN_PAST");
            throw new ErrorResponseException(HttpStatus.BAD_REQUEST, problem, null);
        }

        long minutes = Duration.between(startsAt, endsAt).toMinutes();
        if (!endsAt.isAfter(startsAt)
                || minutes < ScheduleSlot.MIN_DURATION_MINUTES
                || minutes > ScheduleSlot.MAX_DURATION_MINUTES) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.BAD_REQUEST,
                    "Schedule duration must be between 15 and 180 minutes"
            );
            problem.setTitle("Invalid schedule duration");
            problem.setProperty("code", "INVALID_SLOT_DURATION");
            throw new ErrorResponseException(HttpStatus.BAD_REQUEST, problem, null);
        }

        TutorService service = serviceRepository.findById(serviceId)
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
                    "Only the service owner can create schedules for this service"
            );
            problem.setTitle("Forbidden");
            problem.setProperty("code", "NOT_SERVICE_OWNER");
            throw new ErrorResponseException(HttpStatus.FORBIDDEN, problem, null);
        }

        ScheduleSlot candidate = ScheduleSlot.create(actorKeycloakId, serviceId, startsAt, endsAt, now);

        boolean hasOverlap = repository.findActiveByTutorAndRange(actorKeycloakId, candidate.startAt(), candidate.endAt())
                .stream()
                .anyMatch(existing -> candidate.overlaps(existing.startAt(), existing.endAt()));

        if (hasOverlap) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.CONFLICT,
                    "Schedule slot overlaps with an existing active schedule"
            );
            problem.setTitle("Schedule conflict");
            problem.setProperty("code", "SCHEDULE_OVERLAP");
            throw new ErrorResponseException(HttpStatus.CONFLICT, problem, null);
        }

        return ScheduleResponse.from(repository.save(candidate));
    }
}