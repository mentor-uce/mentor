package com.mentor.users.application;

import com.mentor.users.domain.StudentProfile;
import java.util.Optional;

public interface UserProfileRepository {
    boolean emailExists(String email);
    void save(StudentProfile profile);
    Optional<StudentProfile> findByKeycloakId(String subject);
    void upsertProfile(StudentProfile profile);
}