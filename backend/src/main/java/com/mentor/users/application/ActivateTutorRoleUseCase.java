package com.mentor.users.application;

import com.mentor.auth.application.IdentityProvisioning;
import java.util.ArrayList;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Service;
import org.springframework.web.ErrorResponseException;

@Service
public class ActivateTutorRoleUseCase {

    private final IdentityProvisioning identityProvisioning;

    public ActivateTutorRoleUseCase(IdentityProvisioning identityProvisioning) {
        this.identityProvisioning = identityProvisioning;
    }

    public ActivationOutcome execute(String keycloakUserId, boolean emailVerified, List<String> currentRoles) {
        if (!emailVerified) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.FORBIDDEN,
                    "Verify your institutional email before activating tutor mode"
            );
            problem.setTitle("Account not verified");
            problem.setProperty("code", "ACCOUNT_NOT_VERIFIED");
            throw new ErrorResponseException(HttpStatus.FORBIDDEN, problem, null);
        }

        boolean alreadyHadTutorInToken = currentRoles.contains("TUTOR");
        boolean assignedNow = false;

        if (!alreadyHadTutorInToken) {
            try {
                assignedNow = identityProvisioning.assignTutorRole(keycloakUserId);
            } catch (RuntimeException ex) {
                ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Tutor role activation is temporarily unavailable"
                );
                problem.setTitle("Identity service unavailable");
                problem.setProperty("code", "KEYCLOAK_UNAVAILABLE");
                throw new ErrorResponseException(HttpStatus.SERVICE_UNAVAILABLE, problem, ex);
            }
        }

        List<String> updatedRoles = new ArrayList<>(currentRoles);
        if (!updatedRoles.contains("STUDENT")) {
            updatedRoles.add("STUDENT");
        }
        if (!updatedRoles.contains("TUTOR")) {
            updatedRoles.add("TUTOR");
        }
        List<String> sortedRoles = updatedRoles.stream().distinct().sorted().toList();

        String message = assignedNow
                ? "Tutor mode activated successfully"
                : "Tutor mode is already active";

        return new ActivationOutcome(sortedRoles, assignedNow, message);
    }

    public record ActivationOutcome(List<String> roles, boolean tokenRefreshRequired, String message) { }
}