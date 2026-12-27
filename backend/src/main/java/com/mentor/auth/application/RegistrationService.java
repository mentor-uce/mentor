package com.mentor.auth.application;

import com.mentor.users.application.UserProfileRepository;
import com.mentor.users.domain.StudentProfile;
import java.time.Instant;
import java.util.Map;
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
        boolean required=identity.verificationEmailRequired();
        if(required) {
            // The email goes out before the profile is saved: if it cannot be sent, nothing is left half-registered.
            boolean delivered;
            try { delivered=identity.sendVerification(id); }
            catch(RuntimeException unavailable) { delivered=false; }
            if(!delivered) {
                compensate(id);
                throw new RegistrationFailure(503,"The verification email could not be sent. Please try again later");
            }
        }
        try {
            profiles.save(new StudentProfile(id,command.email(),command.fullName(),command.career(),Instant.now()));
        } catch(DataAccessException failure) {
            compensate(id);
            if(failure instanceof DuplicateKeyException) throw new RegistrationFailure(409,"This institutional email is already registered");
            throw new RegistrationFailure(503,"Registration persistence is temporarily unavailable");
        }
        boolean sent=required;
        if(!required) {
            try { sent=identity.sendVerification(id); }
            catch(RuntimeException unavailable) { sent=false; }
        }
        return new Result(id,command.email(),sent,"Student account created");
    }
    /** Returns the normalized address so callers can apply per-address limits. */
    public String validateResendEmail(String email) {
        String address=RegistrationCommand.normalizeEmail(email);
        if(!RegistrationCommand.isInstitutional(address))
            throw new RegistrationFailure(400,"Invalid verification request",Map.of("email","An institutional @uce.edu.ec email is required"));
        return address;
    }
    public void resendVerification(String address) { identity.resendVerification(address); }
    private void compensate(String id) {
        try { identity.deleteCreatedStudent(id); }
        catch(RuntimeException compensation) { log.error("Registration identity compensation requires reconciliation for subject {}",id); }
    }
    public record Result(String id,String email,boolean verificationEmailSent,String message) { }
}
