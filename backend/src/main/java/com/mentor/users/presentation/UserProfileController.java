package com.mentor.users.presentation;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.mentor.users.application.ActivateTutorRoleUseCase;
import com.mentor.users.application.SeedUserPolicy;
import com.mentor.users.application.UserProfileRepository;
import com.mentor.users.domain.StudentProfile;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Identity projection and tutor mode self-activation endpoint. */
@RestController
@RequestMapping("/api/v1/users")
public class UserProfileController {

    private final UserProfileRepository profiles;
    private final ActivateTutorRoleUseCase activateTutorRole;
    private final SeedUserPolicy seedUsers;

    public UserProfileController(
            UserProfileRepository profiles,
            ActivateTutorRoleUseCase activateTutorRole,
            SeedUserPolicy seedUsers
    ) {
        this.profiles = profiles;
        this.activateTutorRole = activateTutorRole;
        this.seedUsers = seedUsers;
    }

    @GetMapping("/me")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Get authenticated user profile")
    public ProfileResponse me(@AuthenticationPrincipal Jwt jwt, Authentication authentication) {
        return buildProfile(jwt, extractRoles(authentication));
    }

    @PutMapping("/me")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Update authenticated user profile")
    public ProfileResponse updateMe(
            @AuthenticationPrincipal Jwt jwt,
            Authentication authentication,
            @Valid @RequestBody UpdateProfileRequest request
    ) {
        var existing = profiles.findByKeycloakId(jwt.getSubject());
        String email = existing.map(StudentProfile::email)
                .orElseGet(() -> {
                    String claimEmail = text(jwt, "email");
                    if (claimEmail == null) {
                        return null;
                    }
                    String normalized = claimEmail.toLowerCase(Locale.ROOT);
                    if (seedUsers.isSeedAddress(normalized)) {
                        if (!seedUsers.allows(normalized)) {
                            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                                    HttpStatus.BAD_REQUEST,
                                    "This email address is not allowed"
                            );
                            problem.setTitle("Invalid profile");
                            problem.setProperty("code", "INVALID_PROFILE");
                            throw new ErrorResponseException(HttpStatus.BAD_REQUEST, problem, null);
                        }
                        String localPart = normalized.substring(0, normalized.indexOf('@'));
                        return localPart + ".example.invalid@uce.edu.ec";
                    }
                    return normalized;
                });

        if (email == null) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.BAD_REQUEST,
                    "Authenticated token does not include an email"
            );
            problem.setTitle("Invalid profile");
            problem.setProperty("code", "INVALID_PROFILE");
            throw new ErrorResponseException(HttpStatus.BAD_REQUEST, problem, null);
        }

        // An existing profile can only be taken over by email when the token proves the email is verified.
        boolean emailVerified = Boolean.TRUE.equals(jwt.getClaims().get("email_verified"));
        if (existing.isEmpty() && !emailVerified && profiles.emailExists(email)) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.FORBIDDEN,
                    "Verify your email before linking an existing profile"
            );
            problem.setTitle("Email not verified");
            problem.setProperty("code", "EMAIL_NOT_VERIFIED");
            throw new ErrorResponseException(HttpStatus.FORBIDDEN, problem, null);
        }

        StudentProfile updated = new StudentProfile(
                jwt.getSubject(),
                email,
                request.fullName(),
                request.career(),
                existing.map(StudentProfile::createdAt).orElseGet(Instant::now)
        );
        profiles.upsertProfile(updated);
        return buildProfile(jwt, extractRoles(authentication));
    }

    @PostMapping("/me/tutor-role")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Activate tutor role for verified student account")
    public TutorRoleResponse activateTutorRole(@AuthenticationPrincipal Jwt jwt, Authentication authentication) {
        List<String> currentRoles = extractRoles(authentication);
        boolean emailVerified = Boolean.TRUE.equals(jwt.getClaims().get("email_verified"));
        var outcome = activateTutorRole.execute(jwt.getSubject(), emailVerified, currentRoles);
        ProfileResponse updatedUser = buildProfile(jwt, outcome.roles());
        return new TutorRoleResponse(updatedUser, outcome.tokenRefreshRequired(), outcome.message());
    }

    @GetMapping("/{id}/public-profile")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(
            summary = "Get the public profile of a user",
            description = "Visible to any authenticated user. Never includes the email or phone number."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Public profile"),
            @ApiResponse(responseCode = "404", description = "NOT_FOUND")
    })
    public PublicProfileResponse publicProfile(@PathVariable String id) {
        StudentProfile profile = profiles.findByKeycloakId(id).orElseThrow(() -> {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "User not found");
            problem.setTitle("Not found");
            problem.setProperty("code", "NOT_FOUND");
            return new ErrorResponseException(HttpStatus.NOT_FOUND, problem, null);
        });
        return new PublicProfileResponse(
                profile.keycloakId(),
                profile.fullName(),
                profile.career(),
                profiles.hasPublishedServices(id)
        );
    }

    private ProfileResponse buildProfile(Jwt jwt, List<String> roles) {
        String fullName = text(jwt, "name");
        if (fullName == null) {
            fullName = text(jwt, "preferred_username");
        }
        String tokenEmail = text(jwt, "email");
        var stored = profiles.findByKeycloakId(jwt.getSubject());
        String resolvedEmail = tokenEmail != null && seedUsers.allows(tokenEmail)
                ? tokenEmail
                : stored.map(StudentProfile::email).orElse(tokenEmail);
        return new ProfileResponse(
                jwt.getSubject(),
                resolvedEmail,
                stored.map(StudentProfile::fullName).orElse(fullName),
                stored.map(StudentProfile::career).orElse(text(jwt, "career")),
                Boolean.TRUE.equals(jwt.getClaims().get("email_verified")),
                roles
        );
    }

    private static List<String> extractRoles(Authentication authentication) {
        return authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .filter(role -> List.of("ROLE_STUDENT", "ROLE_TUTOR", "ROLE_ADMIN").contains(role))
                .map(role -> role.substring(5))
                .distinct()
                .sorted()
                .toList();
    }

    private static String text(Jwt jwt, String claim) {
        Object value = jwt.getClaims().get(claim);
        return value instanceof String text && !text.isBlank() ? text : null;
    }

    public record UpdateProfileRequest(
            @NotBlank(message = "fullName is required")
            @Size(min = 3, max = 200, message = "fullName must be between 3 and 200 characters")
            String fullName,
            @NotBlank(message = "career is required")
            @Size(max = 160, message = "career must be at most 160 characters")
            String career
    ) {
        public UpdateProfileRequest {
            fullName = fullName != null ? fullName.trim() : null;
            career = career != null ? career.trim() : null;
        }
    }

    public record ProfileResponse(
            String id,
            String email,
            String fullName,
            String career,
            boolean emailVerified,
            List<String> roles
    ) { }

    public record PublicProfileResponse(
            String id,
            String fullName,
            String career,
            @JsonProperty("isTutor") boolean isTutor
    ) { }

    public record TutorRoleResponse(
            ProfileResponse user,
            boolean tokenRefreshRequired,
            String message
    ) { }
}
