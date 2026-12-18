package com.mentor.schedules.infrastructure;

import com.mentor.schedules.application.ScheduleRepository;
import com.mentor.schedules.domain.ScheduleSlot;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class PostgresScheduleRepository implements ScheduleRepository {

    private static final RowMapper<ScheduleSlot> ROW_MAPPER = PostgresScheduleRepository::mapRow;

    private final JdbcClient jdbcClient;

    public PostgresScheduleRepository(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    @Override
    public ScheduleSlot save(ScheduleSlot slot) {
        String sql = """
                INSERT INTO tutor_schedules (
                    id,
                    tutor_keycloak_id,
                    service_id,
                    start_at,
                    end_at,
                    active,
                    created_at,
                    updated_at
                )
                VALUES (
                    :id,
                    :tutorKeycloakId,
                    :serviceId,
                    :startAt,
                    :endAt,
                    :active,
                    :createdAt,
                    :updatedAt
                )
                ON CONFLICT (id) DO UPDATE SET
                    service_id = EXCLUDED.service_id,
                    start_at = EXCLUDED.start_at,
                    end_at = EXCLUDED.end_at,
                    active = EXCLUDED.active,
                    updated_at = EXCLUDED.updated_at
                """;

        jdbcClient.sql(sql)
                .param("id", slot.id())
                .param("tutorKeycloakId", slot.tutorKeycloakId())
                .param("serviceId", slot.serviceId())
                .param("startAt", Timestamp.from(slot.startAt()))
                .param("endAt", Timestamp.from(slot.endAt()))
                .param("active", slot.active())
                .param("createdAt", Timestamp.from(slot.createdAt()))
                .param("updatedAt", Timestamp.from(slot.updatedAt()))
                .update();

        return slot;
    }

    @Override
    public Optional<ScheduleSlot> findById(UUID id) {
        return jdbcClient.sql("""
                SELECT id, tutor_keycloak_id, service_id, start_at, end_at,
                       active, created_at, updated_at
                FROM tutor_schedules
                WHERE id = :id
                """)
                .param("id", id)
                .query(ROW_MAPPER)
                .optional();
    }

    @Override
    public List<ScheduleSlot> findActiveByTutorAndRange(String tutorKeycloakId, Instant startAt, Instant endAt) {
        return jdbcClient.sql("""
                SELECT id, tutor_keycloak_id, service_id, start_at, end_at,
                       active, created_at, updated_at
                FROM tutor_schedules
                WHERE tutor_keycloak_id = :tutorKeycloakId
                  AND active = TRUE
                  AND start_at < :endAt
                  AND end_at > :startAt
                ORDER BY start_at ASC
                """)
                .param("tutorKeycloakId", tutorKeycloakId)
                .param("startAt", Timestamp.from(startAt))
                .param("endAt", Timestamp.from(endAt))
                .query(ROW_MAPPER)
                .list();
    }

    @Override
    public List<ScheduleSlot> findActiveByTutorKeycloakId(String tutorKeycloakId) {
        return jdbcClient.sql("""
                SELECT id, tutor_keycloak_id, service_id, start_at, end_at,
                       active, created_at, updated_at
                FROM tutor_schedules
                WHERE tutor_keycloak_id = :tutorKeycloakId
                  AND active = TRUE
                ORDER BY start_at ASC
                """)
                .param("tutorKeycloakId", tutorKeycloakId)
                .query(ROW_MAPPER)
                .list();
    }

    @Override
    public List<ScheduleSlot> findAvailableByServiceId(UUID serviceId, Instant now) {
        return jdbcClient.sql("""
                SELECT id, tutor_keycloak_id, service_id, start_at, end_at,
                       active, created_at, updated_at
                FROM tutor_schedules
                WHERE service_id = :serviceId
                  AND active = TRUE
                  AND start_at >= :now
                ORDER BY start_at ASC, id ASC
                """)
                .param("serviceId", serviceId)
                .param("now", Timestamp.from(now))
                .query(ROW_MAPPER)
                .list();
    }

    @Override
    public void deleteById(UUID id) {
        jdbcClient.sql("DELETE FROM tutor_schedules WHERE id = :id")
                .param("id", id)
                .update();
    }

    private static ScheduleSlot mapRow(ResultSet rs, int rowNum) throws SQLException {
        UUID id = rs.getObject("id", UUID.class);
        String tutorKeycloakId = rs.getString("tutor_keycloak_id");
        UUID serviceId = rs.getObject("service_id", UUID.class);
        Instant startAt = rs.getTimestamp("start_at").toInstant();
        Instant endAt = rs.getTimestamp("end_at").toInstant();
        boolean active = rs.getBoolean("active");
        Instant createdAt = rs.getTimestamp("created_at").toInstant();
        Instant updatedAt = rs.getTimestamp("updated_at").toInstant();

        return new ScheduleSlot(
                id,
                tutorKeycloakId,
                serviceId,
                startAt,
                endAt,
                active,
                createdAt,
                updatedAt
        );
    }
}