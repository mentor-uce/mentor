package com.mentor.services.application;

import com.mentor.services.domain.TutorService;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.web.ErrorResponseException;

@Service
public class GetServicesUseCase {

    private final ServiceRepository repository;
    private final JdbcClient jdbcClient;
    private final Clock clock;

    public GetServicesUseCase(ServiceRepository repository, JdbcClient jdbcClient, Clock clock) {
        this.repository = repository;
        this.jdbcClient = jdbcClient;
        this.clock = clock;
    }

    public ServiceResponse getById(UUID id) {
        TutorService service = repository.findById(id)
                .orElseThrow(() -> {
                    ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                            HttpStatus.NOT_FOUND,
                            "Service not found"
                    );
                    problem.setTitle("Not found");
                    problem.setProperty("code", "SERVICE_NOT_FOUND");
                    return new ErrorResponseException(HttpStatus.NOT_FOUND, problem, null);
                });

        Instant now = Instant.now(clock);
        return toResponse(service, now, true);
    }

    public PageDto<ServiceResponse> getMine(String tutorKeycloakId, int page, int size) {
        Instant now = Instant.now(clock);
        List<ServiceResponse> items = repository.findAllByTutorKeycloakId(tutorKeycloakId).stream()
                .map(service -> toResponse(service, now, true))
                .toList();
        return PageDto.of(items, page, size);
    }

    public PageDto<ServiceResponse> getAllActive(int page, int size) {
        Instant now = Instant.now(clock);
        List<ServiceResponse> items = repository.findAllActive().stream()
                .map(service -> toResponse(service, now, true))
                .toList();
        return PageDto.of(items, page, size);
    }

    private ServiceResponse toResponse(TutorService service, Instant now, boolean includeAvailability) {
        String tutorFullName = resolveTutorFullName(service.tutorKeycloakId());
        if (!includeAvailability) {
            return ServiceResponse.from(service, tutorFullName, null, 0);
        }
        int freeSlotCount = countFreeSlots(service.id(), now);
        Instant nextSlot = findNextAvailableSlotAt(service.id(), now).orElse(null);
        return ServiceResponse.from(service, tutorFullName, nextSlot, freeSlotCount);
    }

    private String resolveTutorFullName(String tutorKeycloakId) {
        try {
            return jdbcClient.sql("SELECT full_name FROM registered_user_profiles WHERE keycloak_id = :id")
                    .param("id", tutorKeycloakId)
                    .query(String.class)
                    .optional()
                    .filter(name -> !name.isBlank())
                    .orElse(tutorKeycloakId);
        } catch (BadSqlGrammarException ignored) {
            return tutorKeycloakId;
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