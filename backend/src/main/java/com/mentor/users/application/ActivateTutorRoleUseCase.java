package com.mentor.users.application;

import com.mentor.auth.application.IdentityProvisioning;
import com.mentor.auth.application.RegistrationFailure;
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

        boolean hadTutorInToken = currentRoles.contains("TUTOR");
        boolean assignedNow = false;

        if (!hadTutorInToken) {
            try {
                assignedNow = identityProvisioning.assignTutorRole(keycloakUserId);
            } catch (RegistrationFailure ex) {
                HttpStatus status = HttpStatus.resolve(ex.status());
                if (status == null || status.is5xxServerError()) {
                    status = HttpStatus.SERVICE_UNAVAILABLE;
                }
                ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, ex.getMessage());
                problem.setTitle(status == HttpStatus.SERVICE_UNAVAILABLE
                        ? "Identity service unavailable"
                        : "Tutor role activation failed");
                problem.setProperty("code", status == HttpStatus.SERVICE_UNAVAILABLE
                        ? "KEYCLOAK_UNAVAILABLE"
                        : "TUTOR_ROLE_ACTIVATION_FAILED");
                throw new ErrorResponseException(status, problem, ex);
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

        boolean tokenRefreshRequired = !hadTutorInToken;
        String message = assignedNow
                ? "Tutor mode activated successfully"
                : "Tutor mode is already active";

        return new ActivationOutcome(sortedRoles, tokenRefreshRequired, message);
    }

    public record ActivationOutcome(List<String> roles, boolean tokenRefreshRequired, String message) { }
}