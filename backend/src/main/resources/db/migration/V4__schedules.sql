CREATE TABLE tutor_schedules (
    id UUID PRIMARY KEY,
    tutor_keycloak_id VARCHAR(255) NOT NULL,
    service_id UUID REFERENCES mentor_services(id) ON DELETE SET NULL,
    start_at TIMESTAMPTZ NOT NULL,
    end_at TIMESTAMPTZ NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT tutor_schedules_time_order_check CHECK (end_at > start_at),
    CONSTRAINT tutor_schedules_duration_check CHECK (
        EXTRACT(EPOCH FROM (end_at - start_at)) >= 900
        AND EXTRACT(EPOCH FROM (end_at - start_at)) <= 10800
    )
);

CREATE INDEX idx_tutor_schedules_tutor_start_end
    ON tutor_schedules (tutor_keycloak_id, start_at, end_at);

CREATE INDEX idx_tutor_schedules_service_start_at
    ON tutor_schedules (service_id, start_at)
    WHERE active = TRUE;