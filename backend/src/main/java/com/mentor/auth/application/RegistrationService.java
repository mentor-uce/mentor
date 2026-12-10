package com.mentor.auth.application;

import com.mentor.users.application.UserProfileRepository;
import com.mentor.users.domain.StudentProfile;
import java.time.Instant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

@Service
public class RegistrationService {
    private static final Logger log=LoggerFactory.getLogger(RegistrationService.class);
    private final IdentityProvisioning identity;
    private final UserProfileRepository profiles;
    public RegistrationService(IdentityProvisioning identity,UserProfileRepository profiles) {
        this.identity=identity; this.profiles=profiles;
    }
    public Result register(RegistrationCommand command) {
        if(profiles.emailExists(command.email())) throw new RegistrationFailure(409,"This institutional email is already registered");
        String id=identity.createStudent(command);
        try {
            profiles.save(new StudentProfile(id,command.email(),command.fullName(),command.career(),Instant.now()));
        } catch(DataAccessException failure) {
            try { identity.deleteCreatedStudent(id); }
            catch(RuntimeException compensation) { log.error("Registration identity compensation requires reconciliation for subject {}",id); }
            if(failure instanceof DuplicateKeyException) throw new RegistrationFailure(409,"This institutional email is already registered");
            throw new RegistrationFailure(503,"Registration persistence is temporarily unavailable");
        }
        boolean sent;
        try { sent=identity.sendVerification(id); }
        catch(RuntimeException unavailable) { sent=false; }
        return new Result(id,command.email(),sent,"Student account created");
    }
    public record Result(String id,String email,boolean verificationEmailSent,String message) { }
}
