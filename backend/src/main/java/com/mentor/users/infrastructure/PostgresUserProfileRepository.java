package com.mentor.users.infrastructure;

import com.mentor.users.application.UserProfileRepository;
import com.mentor.users.domain.StudentProfile;
import java.sql.Timestamp;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class PostgresUserProfileRepository implements UserProfileRepository {
    private final JdbcTemplate database;
    public PostgresUserProfileRepository(JdbcTemplate database) { this.database=database; }
    public boolean emailExists(String email) {
        return Boolean.TRUE.equals(database.queryForObject("select exists(select 1 from mentor_users where email=?)",Boolean.class,email));
    }
    public void save(StudentProfile profile) {
        database.update("insert into mentor_users(keycloak_id,email,full_name,career,created_at) values(?,?,?,?,?)",
                profile.keycloakId(),profile.email(),profile.fullName(),profile.career(),Timestamp.from(profile.createdAt()));
    }
    public Optional<StudentProfile> findByKeycloakId(String subject) {
        return database.query("select keycloak_id,email,full_name,career,created_at from mentor_users where keycloak_id=?",
                (row,index)->new StudentProfile(row.getString(1),row.getString(2),row.getString(3),row.getString(4),row.getTimestamp(5).toInstant()),subject).stream().findFirst();
    }
    public boolean hasPublishedServices(String keycloakId) {
        return Boolean.TRUE.equals(database.queryForObject("select exists(select 1 from mentor_services where tutor_keycloak_id=?)",Boolean.class,keycloakId));
    }
    public void upsertProfile(StudentProfile profile) {
        if (database.update("update mentor_users set full_name=?,career=? where keycloak_id=?",
                profile.fullName(),profile.career(),profile.keycloakId()) == 0
                && database.update("update mentor_users set keycloak_id=?,full_name=?,career=? where lower(email)=lower(?)",
                profile.keycloakId(),profile.fullName(),profile.career(),profile.email()) == 0) {
            save(profile);
        }
    }
}
