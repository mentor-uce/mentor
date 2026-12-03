package com.mentor.users.presentation;

import java.util.List;

import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Read-only identity projection; persisted profile editing is a separate use case. */
@RestController
@RequestMapping("/api/v1/users")
public class UserProfileController {
    private final com.mentor.users.application.UserProfileRepository profiles;
    public UserProfileController(com.mentor.users.application.UserProfileRepository profiles) { this.profiles=profiles; }
    @GetMapping("/me")
    @SecurityRequirement(name = "bearerAuth")
    public ProfileResponse me(@AuthenticationPrincipal Jwt jwt, Authentication authentication) {
        var roles = authentication.getAuthorities().stream().map(GrantedAuthority::getAuthority)
                .filter(role -> List.of("ROLE_STUDENT", "ROLE_TUTOR", "ROLE_ADMIN").contains(role))
                .map(role -> role.substring(5)).distinct().sorted().toList();
        String fullName = text(jwt, "name");
        if (fullName == null) fullName = text(jwt, "preferred_username");
        var stored=profiles.findByKeycloakId(jwt.getSubject());
        return new ProfileResponse(jwt.getSubject(), stored.map(com.mentor.users.domain.StudentProfile::email).orElse(text(jwt,"email")),
                stored.map(com.mentor.users.domain.StudentProfile::fullName).orElse(fullName),
                stored.map(com.mentor.users.domain.StudentProfile::career).orElse(text(jwt,"career")),
                Boolean.TRUE.equals(jwt.getClaims().get("email_verified")), roles);
    }

    private static String text(Jwt jwt, String claim) {
        Object value = jwt.getClaims().get(claim);
        return value instanceof String text && !text.isBlank() ? text : null;
    }

    public record ProfileResponse(String id, String email, String fullName, String career,
                                  boolean emailVerified, List<String> roles) { }
}
