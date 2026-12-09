package com.mentor.schedules.application;

import com.mentor.schedules.domain.ScheduleSlot;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Service;
import org.springframework.web.ErrorResponseException;

@Service
public class DeleteScheduleUseCase {

    private final ScheduleRepository repository;

    public DeleteScheduleUseCase(ScheduleRepository repository) {
        this.repository = repository;
    }

    public void execute(UUID scheduleId, String actorKeycloakId, List<String> roles) {
        ScheduleSlot slot = repository.findById(scheduleId)
                .orElseThrow(() -> {
                    ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                            HttpStatus.NOT_FOUND,
                            "Schedule not found"
                    );
                    problem.setTitle("Not found");
                    problem.setProperty("code", "SCHEDULE_NOT_FOUND");
                    return new ErrorResponseException(HttpStatus.NOT_FOUND, problem, null);
                });

        boolean isOwner = slot.tutorKeycloakId().equals(actorKeycloakId);
        boolean isAdmin = roles.contains("ADMIN");
        if (!isOwner && !isAdmin) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.FORBIDDEN,
                    "Only the schedule owner can delete this schedule"
            );
            problem.setTitle("Forbidden");
            problem.setProperty("code", "NOT_SCHEDULE_OWNER");
            throw new ErrorResponseException(HttpStatus.FORBIDDEN, problem, null);
        }

        repository.deleteById(scheduleId);
    }

    public List<ScheduleResponse> listMine(String tutorKeycloakId) {
        return repository.findActiveByTutorKeycloakId(tutorKeycloakId).stream()
                .map(ScheduleResponse::from)
                .toList();
    }
}