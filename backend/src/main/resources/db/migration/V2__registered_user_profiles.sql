CREATE TABLE mentor_users (
    keycloak_id VARCHAR(255) PRIMARY KEY,
    email VARCHAR(254) NOT NULL UNIQUE,
    full_name VARCHAR(200) NOT NULL,
    career VARCHAR(160) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT mentor_users_institutional_email CHECK (email = lower(email) AND email LIKE '%@uce.edu.ec')
);
