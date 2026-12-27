package com.mentor.users.application;

import com.mentor.users.domain.StudentProfile;
import java.util.Optional;

public interface UserProfileRepository {
    boolean emailExists(String email);
    void save(StudentProfile profile);
    Optional<StudentProfile> findByKeycloakId(String subject);
    void upsertProfile(StudentProfile profile);
    /** True when the user has published at least one tutoring service, active or not. */
    boolean hasPublishedServices(String keycloakId);
}