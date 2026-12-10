package com.mentor.services.infrastructure;

import com.mentor.services.application.ServiceRepository;
import com.mentor.services.application.ServiceSearchCriteria;
import com.mentor.services.domain.ServiceModality;
import com.mentor.services.domain.TutorService;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class PostgresServiceRepository implements ServiceRepository {

    private static final RowMapper<TutorService> ROW_MAPPER = PostgresServiceRepository::mapRow;

    private final JdbcClient jdbcClient;

    public PostgresServiceRepository(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    @Override
    public TutorService save(TutorService service) {
        String sql = """
                INSERT INTO mentor_services (
                    id,
                    tutor_keycloak_id,
                    title,
                    subject,
                    description,
                    modality,
                    meeting_point,
                    hourly_price_cents,
                    duration_minutes,
                    active,
                    created_at,
                    updated_at
                )
                VALUES (
                    :id,
                    :tutorKeycloakId,
                    :title,
                    :subject,
                    :description,
                    :modality,
                    :meetingPoint,
                    :hourlyPriceCents,
                    :durationMinutes,
                    :active,
                    :createdAt,
                    :updatedAt
                )
                ON CONFLICT (id) DO UPDATE SET
                    title = EXCLUDED.title,
                    subject = EXCLUDED.subject,
                    description = EXCLUDED.description,
                    modality = EXCLUDED.modality,
                    meeting_point = EXCLUDED.meeting_point,
                    hourly_price_cents = EXCLUDED.hourly_price_cents,
                    duration_minutes = EXCLUDED.duration_minutes,
                    active = EXCLUDED.active,
                    updated_at = EXCLUDED.updated_at
                """;

        String normalizedMeetingPoint = service.modality() == ServiceModality.VIRTUAL
                ? null
                : service.meetingPoint();

        jdbcClient.sql(sql)
                .param("id", service.id())
                .param("tutorKeycloakId", service.tutorKeycloakId())
                .param("title", service.title())
                .param("subject", service.subject())
                .param("description", service.description())
                .param("modality", service.modality().name())
                .param("meetingPoint", normalizedMeetingPoint)
                .param("hourlyPriceCents", service.hourlyPriceCents())
                .param("durationMinutes", service.durationMinutes())
                .param("active", service.active())
                .param("createdAt", Timestamp.from(service.createdAt()))
                .param("updatedAt", Timestamp.from(service.updatedAt()))
                .update();

        return service;
    }

    @Override
    public Optional<TutorService> findById(UUID id) {
        return jdbcClient.sql("""
                SELECT id, tutor_keycloak_id, title, subject, description, modality,
                       meeting_point, hourly_price_cents, duration_minutes, active,
                       created_at, updated_at
                FROM mentor_services
                WHERE id = :id
                """)
                .param("id", id)
                .query(ROW_MAPPER)
                .optional();
    }

    @Override
    public List<TutorService> findAllByTutorKeycloakId(String tutorKeycloakId) {
        return jdbcClient.sql("""
                SELECT id, tutor_keycloak_id, title, subject, description, modality,
                       meeting_point, hourly_price_cents, duration_minutes, active,
                       created_at, updated_at
                FROM mentor_services
                WHERE tutor_keycloak_id = :tutorKeycloakId
                ORDER BY created_at DESC
                """)
                .param("tutorKeycloakId", tutorKeycloakId)
                .query(ROW_MAPPER)
                .list();
    }

    @Override
    public List<TutorService> findAllActive() {
        return jdbcClient.sql("""
                SELECT id, tutor_keycloak_id, title, subject, description, modality,
                       meeting_point, hourly_price_cents, duration_minutes, active,
                       created_at, updated_at
                FROM mentor_services
                WHERE active = TRUE
                ORDER BY created_at DESC, id ASC
                """)
                .query(ROW_MAPPER)
                .list();
    }

    @Override
    public List<TutorService> searchActive(ServiceSearchCriteria criteria) {
        StringBuilder sql = new StringBuilder("""
                SELECT id, tutor_keycloak_id, title, subject, description, modality,
                       meeting_point, hourly_price_cents, duration_minutes, active,
                       created_at, updated_at
                FROM mentor_services
                WHERE active = TRUE
                """);

        Map<String, Object> params = new LinkedHashMap<>();

        if (criteria.query() != null) {
            sql.append("""
                    AND (
                        LOWER(title) LIKE :queryPattern ESCAPE '\\'
                        OR LOWER(subject) LIKE :queryPattern ESCAPE '\\'
                        OR LOWER(description) LIKE :queryPattern ESCAPE '\\'
                    )
                    """);
            params.put("queryPattern", toContainsPattern(criteria.query()));
        }

        if (criteria.subject() != null) {
            sql.append(" AND LOWER(subject) LIKE :subjectPattern ESCAPE '\\\\' ");
            params.put("subjectPattern", toContainsPattern(criteria.subject()));
        }

        if (criteria.modality() != null) {
            sql.append(" AND modality = :modality ");
            params.put("modality", criteria.modality().name());
        }

        String sessionPriceExpr = "ROUND((hourly_price_cents::numeric * duration_minutes) / 60.0)";
        if (criteria.minPriceCents() != null) {
            sql.append(" AND ").append(sessionPriceExpr).append(" >= :minPriceCents ");
            params.put("minPriceCents", criteria.minPriceCents());
        }

        if (criteria.maxPriceCents() != null) {
            sql.append(" AND ").append(sessionPriceExpr).append(" <= :maxPriceCents ");
            params.put("maxPriceCents", criteria.maxPriceCents());
        }

        if (criteria.availableFrom() != null || criteria.availableTo() != null) {
            sql.append("""
                    AND EXISTS (
                        SELECT 1
                        FROM tutor_schedules ts
                        WHERE ts.service_id = mentor_services.id
                          AND ts.active = TRUE
                          AND ts.start_at >= :now
                    """);
            params.put("now", Timestamp.from(criteria.now()));
            if (criteria.availableFrom() != null) {
                sql.append(" AND ts.start_at >= :availableFrom ");
                params.put("availableFrom", Timestamp.from(criteria.availableFrom()));
            }
            if (criteria.availableTo() != null) {
                sql.append(" AND ts.start_at <= :availableTo ");
                params.put("availableTo", Timestamp.from(criteria.availableTo()));
            }
            sql.append(") ");
        }

        sql.append(" ORDER BY ").append(resolveOrderBy(criteria.sort())).append(", id ASC");

        JdbcClient.StatementSpec statement = jdbcClient.sql(sql.toString());
        for (Map.Entry<String, Object> entry : params.entrySet()) {
            statement = statement.param(entry.getKey(), entry.getValue());
        }
        return statement.query(ROW_MAPPER).list();
    }

    private static String toContainsPattern(String raw) {
        String escaped = raw.toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        return "%" + escaped + "%";
    }

    private static String resolveOrderBy(String sort) {
        if (sort == null || sort.isBlank()) {
            return "created_at DESC";
        }
        return switch (sort) {
            case "createdAt,asc" -> "created_at ASC";
            case "title,asc" -> "LOWER(title) ASC";
            case "title,desc" -> "LOWER(title) DESC";
            case "subject,asc" -> "LOWER(subject) ASC";
            case "subject,desc" -> "LOWER(subject) DESC";
            case "sessionPriceCents,asc" -> "ROUND((hourly_price_cents::numeric * duration_minutes) / 60.0) ASC";
            case "sessionPriceCents,desc" -> "ROUND((hourly_price_cents::numeric * duration_minutes) / 60.0) DESC";
            case "hourlyPriceCents,asc" -> "hourly_price_cents ASC";
            case "hourlyPriceCents,desc" -> "hourly_price_cents DESC";
            default -> "created_at DESC";
        };
    }

    public String findTutorFullName(String tutorKeycloakId) {
        return jdbcClient.sql("""
                SELECT full_name
                FROM registered_user_profiles
                WHERE keycloak_id = :tutorKeycloakId
                """)
                .param("tutorKeycloakId", tutorKeycloakId)
                .query(String.class)
                .optional()
                .filter(name -> !name.isBlank())
                .orElse(tutorKeycloakId);
    }

    public boolean hasSchedulesForService(UUID serviceId) {
        Integer count = jdbcClient.sql("""
                SELECT COUNT(*)
                FROM tutor_schedules
                WHERE service_id = :serviceId
                """)
                .param("serviceId", serviceId)
                .query(Integer.class)
                .optional()
                .orElse(0);
        return count > 0;
    }

    public int countFreeSlotsForService(UUID serviceId, Instant now) {
        Integer count = jdbcClient.sql("""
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
        return count;
    }

    public Optional<Instant> findNextAvailableSlotAt(UUID serviceId, Instant now) {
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
    }

    private static TutorService mapRow(ResultSet rs, int rowNum) throws SQLException {
        UUID id = rs.getObject("id", UUID.class);
        String tutorKeycloakId = rs.getString("tutor_keycloak_id");
        String title = rs.getString("title");
        String subject = rs.getString("subject");
        String description = rs.getString("description");
        ServiceModality modality = ServiceModality.valueOf(rs.getString("modality"));
        String meetingPoint = rs.getString("meeting_point");
        int hourlyPriceCents = rs.getInt("hourly_price_cents");
        int durationMinutes = rs.getInt("duration_minutes");
        boolean active = rs.getBoolean("active");
        Instant createdAt = rs.getTimestamp("created_at").toInstant();
        Instant updatedAt = rs.getTimestamp("updated_at").toInstant();

        return new TutorService(
                id,
                tutorKeycloakId,
                title,
                subject,
                description,
                modality,
                meetingPoint,
                hourlyPriceCents,
                durationMinutes,
                active,
                createdAt,
                updatedAt
        );
    }
}