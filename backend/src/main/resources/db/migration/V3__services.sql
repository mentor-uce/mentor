-- Tutoring services published by tutors (MEN-97).
-- V3 is reserved for services; V4 will introduce schedules (MEN-105).

CREATE TABLE mentor_services (
    id UUID PRIMARY KEY,
    tutor_keycloak_id VARCHAR(255) NOT NULL,
    title VARCHAR(160) NOT NULL,
    subject VARCHAR(160) NOT NULL,
    description TEXT NOT NULL,
    modality VARCHAR(20) NOT NULL,
    meeting_point VARCHAR(255),
    hourly_price_cents INTEGER NOT NULL DEFAULT 0,
    duration_minutes INTEGER NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT mentor_services_modality_check CHECK (modality IN ('VIRTUAL', 'IN_PERSON')),
    CONSTRAINT mentor_services_meeting_point_check CHECK (
        (modality = 'VIRTUAL' AND (meeting_point IS NULL OR btrim(meeting_point) = ''))
        OR (modality = 'IN_PERSON' AND meeting_point IS NOT NULL AND btrim(meeting_point) <> '')
    ),
    CONSTRAINT mentor_services_hourly_price_check CHECK (hourly_price_cents >= 0),
    CONSTRAINT mentor_services_duration_check CHECK (duration_minutes >= 15 AND duration_minutes <= 180)
);

CREATE INDEX idx_mentor_services_tutor_keycloak_id
    ON mentor_services (tutor_keycloak_id);

CREATE INDEX idx_mentor_services_active_modality_subject
    ON mentor_services (active, modality, lower(subject));

CREATE INDEX idx_mentor_services_active_created_at
    ON mentor_services (active, created_at DESC);
