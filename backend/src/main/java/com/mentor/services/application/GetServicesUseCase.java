package com.mentor.services.application;

import com.mentor.services.domain.ServiceModality;
import com.mentor.services.domain.TutorService;
import java.sql.Timestamp;
import java.text.Normalizer;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.web.ErrorResponseException;

@Service
public class GetServicesUseCase {

    private static final Pattern COMBINING_MARKS = Pattern.compile("\\p{M}+");
    private static final String DEFAULT_SORT = "createdAt,desc";
    private static final Set<String> ALLOWED_SORTS = Set.of(
            "createdAt,asc",
            "createdAt,desc",
            "title,asc",
            "title,desc",
            "subject,asc",
            "subject,desc",
            "sessionPriceCents,asc",
            "sessionPriceCents,desc",
            "hourlyPriceCents,asc",
            "hourlyPriceCents,desc",
            "nextAvailableSlotAt,asc",
            "nextAvailableSlotAt,desc"
    );

    private final ServiceRepository repository;
    private final JdbcClient jdbcClient;
    private final Clock clock;

    public GetServicesUseCase(ServiceRepository repository, JdbcClient jdbcClient, Clock clock) {
        this.repository = repository;
        this.jdbcClient = jdbcClient;
        this.clock = clock;
    }

    public ServiceResponse getById(UUID id, String actorKeycloakId) {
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
        return toResponse(service, now, true, actorKeycloakId);
    }

    public PageDto<ServiceResponse> getMine(String tutorKeycloakId, int page, int size) {
        PageDto.validate(page, size);
        Instant now = Instant.now(clock);
        List<ServiceResponse> items = repository.findAllByTutorKeycloakId(tutorKeycloakId).stream()
                .map(service -> toResponse(service, now, true, tutorKeycloakId))
                .toList();
        return PageDto.of(items, page, size);
    }

    public PageDto<ServiceResponse> getAllActive(int page, int size) {
        return searchActive(null, null, null, null, null, null, null, null, DEFAULT_SORT, page, size);
    }

    public PageDto<ServiceResponse> searchActive(
            String actorKeycloakId,
            String query,
            String subject,
            String modality,
            Integer minPriceCents,
            Integer maxPriceCents,
            Instant availableFrom,
            Instant availableTo,
            String sort,
            int page,
            int size
    ) {
        List<FieldError> errors = new ArrayList<>();
        if (page < 0) {
            errors.add(new FieldError("page", "MIN_VALUE", "page must be greater than or equal to 0"));
        }
        if (size < 1 || size > PageDto.MAX_PAGE_SIZE) {
            errors.add(new FieldError("size", "OUT_OF_RANGE", "size must be between 1 and " + PageDto.MAX_PAGE_SIZE));
        }

        ServiceModality resolvedModality = parseModality(modality, errors);
        if (minPriceCents != null && minPriceCents < 0) {
            errors.add(new FieldError("minPriceCents", "MIN_VALUE", "minPriceCents must be non-negative"));
        }
        if (maxPriceCents != null && maxPriceCents < 0) {
            errors.add(new FieldError("maxPriceCents", "MIN_VALUE", "maxPriceCents must be non-negative"));
        }
        if (minPriceCents != null && maxPriceCents != null && minPriceCents > maxPriceCents) {
            errors.add(new FieldError("minPriceCents", "INVALID_RANGE", "minPriceCents cannot exceed maxPriceCents"));
        }
        if (availableFrom != null && availableTo != null && availableFrom.isAfter(availableTo)) {
            errors.add(new FieldError("availableFrom", "INVALID_RANGE", "availableFrom cannot be after availableTo"));
        }

        String resolvedSort = (sort == null || sort.isBlank()) ? DEFAULT_SORT : sort.trim();
        if (!ALLOWED_SORTS.contains(resolvedSort)) {
            errors.add(new FieldError("sort", "INVALID_SORT", "Unsupported sort parameter: " + resolvedSort));
        }

        if (!errors.isEmpty()) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.BAD_REQUEST,
                    "Invalid service search parameters"
            );
            problem.setTitle("Validation error");
            problem.setProperty("code", "VALIDATION_ERROR");
            problem.setProperty("fieldErrors", errors);
            throw new ErrorResponseException(HttpStatus.BAD_REQUEST, problem, null);
        }

        Instant now = Instant.now(clock);
        ServiceSearchCriteria criteria = new ServiceSearchCriteria(
                normalizeBlank(query),
                normalizeBlank(subject),
                resolvedModality,
                minPriceCents,
                maxPriceCents,
                availableFrom,
                availableTo,
                resolvedSort,
                now
        );

        List<ServiceResponse> items = repository.searchActive(criteria).stream()
                .map(service -> toResponse(service, now, true, actorKeycloakId))
                .sorted(buildComparator(resolvedSort))
                .toList();
        return PageDto.of(items, page, size);
    }

    private static String normalizeBlank(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private static ServiceModality parseModality(String raw, List<FieldError> errors) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String normalized = raw.trim().toUpperCase(Locale.ROOT);
        if ("PRESENCIAL".equals(normalized)) {
            return ServiceModality.IN_PERSON;
        }
        try {
            return ServiceModality.valueOf(normalized);
        } catch (IllegalArgumentException ex) {
            errors.add(new FieldError("modality", "INVALID_MODALITY", "modality must be VIRTUAL or IN_PERSON"));
            return null;
        }
    }

    private static Comparator<ServiceResponse> buildComparator(String sort) {
        Comparator<ServiceResponse> primary = switch (sort) {
            case "createdAt,asc" -> Comparator.comparing(ServiceResponse::createdAt);
            case "title,asc" -> Comparator.comparing(s -> sortKey(s.title()));
            case "title,desc" -> Comparator.comparing((ServiceResponse s) -> sortKey(s.title())).reversed();
            case "subject,asc" -> Comparator.comparing(s -> sortKey(s.subject()));
            case "subject,desc" -> Comparator.comparing((ServiceResponse s) -> sortKey(s.subject())).reversed();
            case "sessionPriceCents,asc" -> Comparator.comparingInt(ServiceResponse::sessionPriceCents);
            case "sessionPriceCents,desc" -> Comparator.comparingInt(ServiceResponse::sessionPriceCents).reversed();
            case "hourlyPriceCents,asc" -> Comparator.comparingInt(ServiceResponse::hourlyPriceCents);
            case "hourlyPriceCents,desc" -> Comparator.comparingInt(ServiceResponse::hourlyPriceCents).reversed();
            case "nextAvailableSlotAt,asc" -> Comparator.comparing(
                    ServiceResponse::nextAvailableSlotAt,
                    Comparator.nullsLast(Comparator.naturalOrder())
            );
            case "nextAvailableSlotAt,desc" -> Comparator.comparing(
                    ServiceResponse::nextAvailableSlotAt,
                    Comparator.nullsLast(Comparator.reverseOrder())
            );
            default -> Comparator.comparing(ServiceResponse::createdAt).reversed();
        };
        return primary.thenComparing(ServiceResponse::id);
    }

    private static String sortKey(String value) {
        String normalized = Normalizer.normalize(value, Normalizer.Form.NFD);
        return COMBINING_MARKS.matcher(normalized).replaceAll("").toLowerCase(Locale.ROOT);
    }

    private ServiceResponse toResponse(
            TutorService service,
            Instant now,
            boolean includeAvailability,
            String actorKeycloakId
    ) {
        // The meeting point is private: only the tutor who owns the service can see it.
        boolean isOwner = service.tutorKeycloakId().equals(actorKeycloakId);
        String tutorFullName = resolveTutorFullName(service.tutorKeycloakId());
        if (!includeAvailability) {
            return ServiceResponse.from(service, tutorFullName, null, 0, isOwner);
        }
        int freeSlotCount = countFreeSlots(service.id(), now);
        Instant nextSlot = findNextAvailableSlotAt(service.id(), now).orElse(null);
        return ServiceResponse.from(service, tutorFullName, nextSlot, freeSlotCount, isOwner);
    }

    private String resolveTutorFullName(String tutorKeycloakId) {
        try {
            return jdbcClient.sql("SELECT full_name FROM mentor_users WHERE keycloak_id = :id")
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