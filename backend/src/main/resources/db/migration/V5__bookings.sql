-- Bookings, first slice (MEN-189): free sessions only.
-- A PENDING booking does not lock the slot; only CONFIRMED does (see API contract 2.3.1).

CREATE TABLE bookings (
    id UUID PRIMARY KEY,
    service_id UUID NOT NULL REFERENCES mentor_services(id),
    slot_id UUID REFERENCES tutor_schedules(id) ON DELETE SET NULL,
    student_keycloak_id VARCHAR(255) NOT NULL,
    tutor_keycloak_id VARCHAR(255) NOT NULL,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) NOT NULL,
    note VARCHAR(500),
    agreed_price_cents INTEGER NOT NULL DEFAULT 0,
    reason_code VARCHAR(80),
    cancellation_actor VARCHAR(20),
    cancellation_reason VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT bookings_status_check CHECK (
        status IN ('PENDING', 'CONFIRMED', 'REJECTED', 'EXPIRED', 'CANCELLED', 'NO_SHOW', 'COMPLETED')
    ),
    CONSTRAINT bookings_time_order_check CHECK (ends_at > starts_at),
    CONSTRAINT bookings_price_check CHECK (agreed_price_cents >= 0),
    CONSTRAINT bookings_cancellation_actor_check CHECK (
        cancellation_actor IS NULL OR cancellation_actor IN ('STUDENT', 'TUTOR')
    )
);

-- The same student cannot hold two active requests for the same slot.
CREATE UNIQUE INDEX uq_bookings_student_slot_active
    ON bookings (student_keycloak_id, slot_id)
    WHERE status IN ('PENDING', 'CONFIRMED') AND slot_id IS NOT NULL;

-- Only one CONFIRMED booking per slot.
CREATE UNIQUE INDEX uq_bookings_slot_confirmed
    ON bookings (slot_id)
    WHERE status = 'CONFIRMED' AND slot_id IS NOT NULL;

CREATE INDEX idx_bookings_student_starts_at ON bookings (student_keycloak_id, starts_at DESC);
CREATE INDEX idx_bookings_tutor_starts_at ON bookings (tutor_keycloak_id, starts_at DESC);

-- Idempotency keys for client-initiated writes (scoped per caller).
CREATE TABLE booking_idempotency_keys (
    student_keycloak_id VARCHAR(255) NOT NULL,
    idempotency_key UUID NOT NULL,
    request_hash VARCHAR(64) NOT NULL,
    booking_id UUID REFERENCES bookings(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (student_keycloak_id, idempotency_key)
);
