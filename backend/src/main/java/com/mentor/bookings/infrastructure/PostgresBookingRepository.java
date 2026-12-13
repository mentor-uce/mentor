package com.mentor.bookings.infrastructure;

import com.mentor.bookings.application.BookingRepository;
import com.mentor.bookings.domain.Booking;
import com.mentor.bookings.domain.BookingStatus;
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
public class PostgresBookingRepository implements BookingRepository {

    private static final String COLUMNS = """
            id, service_id, slot_id, student_keycloak_id, tutor_keycloak_id, starts_at, ends_at,
            status, note, agreed_price_cents, reason_code, cancellation_actor, cancellation_reason,
            created_at, updated_at
            """;

    private static final RowMapper<Booking> ROW_MAPPER = PostgresBookingRepository::mapRow;

    private final JdbcClient jdbcClient;

    public PostgresBookingRepository(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    @Override
    public Booking save(Booking booking) {
        jdbcClient.sql("""
                INSERT INTO bookings (
                    id, service_id, slot_id, student_keycloak_id, tutor_keycloak_id, starts_at, ends_at,
                    status, note, agreed_price_cents, reason_code, cancellation_actor, cancellation_reason,
                    created_at, updated_at
                )
                VALUES (
                    :id, :serviceId, :slotId, :studentKeycloakId, :tutorKeycloakId, :startsAt, :endsAt,
                    :status, :note, :agreedPriceCents, :reasonCode, :cancellationActor, :cancellationReason,
                    :createdAt, :updatedAt
                )
                ON CONFLICT (id) DO UPDATE SET
                    status = EXCLUDED.status,
                    reason_code = EXCLUDED.reason_code,
                    cancellation_actor = EXCLUDED.cancellation_actor,
                    cancellation_reason = EXCLUDED.cancellation_reason,
                    updated_at = EXCLUDED.updated_at
                """)
                .param("id", booking.id())
                .param("serviceId", booking.serviceId())
                .param("slotId", booking.slotId())
                .param("studentKeycloakId", booking.studentKeycloakId())
                .param("tutorKeycloakId", booking.tutorKeycloakId())
                .param("startsAt", Timestamp.from(booking.startsAt()))
                .param("endsAt", Timestamp.from(booking.endsAt()))
                .param("status", booking.status().name())
                .param("note", booking.note())
                .param("agreedPriceCents", booking.agreedPriceCents())
                .param("reasonCode", booking.reasonCode())
                .param("cancellationActor", booking.cancellationActor())
                .param("cancellationReason", booking.cancellationReason())
                .param("createdAt", Timestamp.from(booking.createdAt()))
                .param("updatedAt", Timestamp.from(booking.updatedAt()))
                .update();
        return booking;
    }

    @Override
    public Optional<Booking> findById(UUID id) {
        return jdbcClient.sql("SELECT " + COLUMNS + " FROM bookings WHERE id = :id")
                .param("id", id)
                .query(ROW_MAPPER)
                .optional();
    }

    @Override
    public Optional<Booking> findByIdForUpdate(UUID id) {
        return jdbcClient.sql("SELECT " + COLUMNS + " FROM bookings WHERE id = :id FOR UPDATE")
                .param("id", id)
                .query(ROW_MAPPER)
                .optional();
    }

    @Override
    public List<Booking> findByParticipant(
            String keycloakId, boolean asTutor, BookingStatus status, int limit, int offset
    ) {
        return jdbcClient.sql("SELECT " + COLUMNS + " FROM bookings WHERE "
                        + (asTutor ? "tutor_keycloak_id" : "student_keycloak_id") + " = :user"
                        + " AND (CAST(:status AS VARCHAR) IS NULL OR status = CAST(:status AS VARCHAR))"
                        + " ORDER BY starts_at DESC, id ASC LIMIT :limit OFFSET :offset")
                .param("user", keycloakId)
                .param("status", status == null ? null : status.name(), java.sql.Types.VARCHAR)
                .param("limit", limit)
                .param("offset", offset)
                .query(ROW_MAPPER)
                .list();
    }

    @Override
    public long countByParticipant(String keycloakId, boolean asTutor, BookingStatus status) {
        return jdbcClient.sql("SELECT COUNT(*) FROM bookings WHERE "
                        + (asTutor ? "tutor_keycloak_id" : "student_keycloak_id") + " = :user"
                        + " AND (CAST(:status AS VARCHAR) IS NULL OR status = CAST(:status AS VARCHAR))")
                .param("user", keycloakId)
                .param("status", status == null ? null : status.name(), java.sql.Types.VARCHAR)
                .query(Long.class)
                .single();
    }

    @Override
    public boolean existsConfirmedForSlot(UUID slotId) {
        return jdbcClient.sql("SELECT EXISTS (SELECT 1 FROM bookings WHERE slot_id = :slotId AND status = 'CONFIRMED')")
                .param("slotId", slotId)
                .query(Boolean.class)
                .single();
    }

    @Override
    public int rejectOtherPendingForSlot(UUID slotId, UUID confirmedBookingId, String reasonCode, Instant now) {
        return jdbcClient.sql("""
                UPDATE bookings
                SET status = 'REJECTED', reason_code = :reasonCode, updated_at = :now
                WHERE slot_id = :slotId AND status = 'PENDING' AND id <> :confirmedId
                """)
                .param("reasonCode", reasonCode)
                .param("now", Timestamp.from(now))
                .param("slotId", slotId)
                .param("confirmedId", confirmedBookingId)
                .update();
    }

    @Override
    public boolean existsActiveForStudentAndSlot(String studentKeycloakId, UUID slotId) {
        return jdbcClient.sql("""
                SELECT EXISTS (
                    SELECT 1 FROM bookings
                    WHERE student_keycloak_id = :student
                      AND slot_id = :slotId
                      AND status IN ('PENDING', 'CONFIRMED')
                )
                """)
                .param("student", studentKeycloakId)
                .param("slotId", slotId)
                .query(Boolean.class)
                .single();
    }

    @Override
    public boolean claimIdempotencyKey(String studentKeycloakId, UUID key, String requestHash, Instant now) {
        int inserted = jdbcClient.sql("""
                INSERT INTO booking_idempotency_keys (student_keycloak_id, idempotency_key, request_hash, created_at)
                VALUES (:student, :key, :hash, :createdAt)
                ON CONFLICT (student_keycloak_id, idempotency_key) DO NOTHING
                """)
                .param("student", studentKeycloakId)
                .param("key", key)
                .param("hash", requestHash)
                .param("createdAt", Timestamp.from(now))
                .update();
        return inserted == 1;
    }

    @Override
    public Optional<IdempotencyRecord> findIdempotencyRecord(String studentKeycloakId, UUID key) {
        return jdbcClient.sql("""
                SELECT request_hash, booking_id
                FROM booking_idempotency_keys
                WHERE student_keycloak_id = :student AND idempotency_key = :key
                """)
                .param("student", studentKeycloakId)
                .param("key", key)
                .query((rs, rowNum) -> new IdempotencyRecord(
                        rs.getString("request_hash"),
                        rs.getObject("booking_id", UUID.class)
                ))
                .optional();
    }

    @Override
    public void attachBookingToIdempotencyKey(String studentKeycloakId, UUID key, UUID bookingId) {
        jdbcClient.sql("""
                UPDATE booking_idempotency_keys
                SET booking_id = :bookingId
                WHERE student_keycloak_id = :student AND idempotency_key = :key
                """)
                .param("bookingId", bookingId)
                .param("student", studentKeycloakId)
                .param("key", key)
                .update();
    }

    private static Booking mapRow(ResultSet rs, int rowNum) throws SQLException {
        return new Booking(
                rs.getObject("id", UUID.class),
                rs.getObject("service_id", UUID.class),
                rs.getObject("slot_id", UUID.class),
                rs.getString("student_keycloak_id"),
                rs.getString("tutor_keycloak_id"),
                rs.getTimestamp("starts_at").toInstant(),
                rs.getTimestamp("ends_at").toInstant(),
                BookingStatus.valueOf(rs.getString("status")),
                rs.getString("note"),
                rs.getInt("agreed_price_cents"),
                rs.getString("reason_code"),
                rs.getString("cancellation_actor"),
                rs.getString("cancellation_reason"),
                rs.getTimestamp("created_at").toInstant(),
                rs.getTimestamp("updated_at").toInstant()
        );
    }
}
