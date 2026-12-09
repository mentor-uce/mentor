package com.mentor.schedules.application;

import com.mentor.schedules.domain.ScheduleSlot;
import java.time.Clock;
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
    private final Clock clock;

    public CreateScheduleUseCase(ScheduleRepository repository, Clock clock) {
        this.repository = repository;
        this.clock = clock;
    }

    public ScheduleResponse execute(
            String actorKeycloakId,
            List<String> roles,
            UUID serviceId,
            Instant startAt,
            Instant endAt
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

        Instant now = Instant.now(clock);
        ScheduleSlot candidate;
        try {
            candidate = ScheduleSlot.create(actorKeycloakId, serviceId, startAt, endAt, now);
        } catch (IllegalArgumentException ex) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, ex.getMessage());
            problem.setTitle("Invalid schedule slot");
            problem.setProperty("code", "INVALID_SCHEDULE_SLOT");
            throw new ErrorResponseException(HttpStatus.BAD_REQUEST, problem, ex);
        }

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