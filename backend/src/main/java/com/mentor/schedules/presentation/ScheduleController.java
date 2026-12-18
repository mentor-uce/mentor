package com.mentor.schedules.presentation;

import com.mentor.schedules.application.CreateScheduleUseCase;
import com.mentor.schedules.application.DeleteScheduleUseCase;
import com.mentor.schedules.application.ScheduleResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/schedules")
@Tag(name = "Schedules", description = "Tutor availability slots management in UTC")
public class ScheduleController {

    private final CreateScheduleUseCase createScheduleUseCase;
    private final DeleteScheduleUseCase deleteScheduleUseCase;

    public ScheduleController(
            CreateScheduleUseCase createScheduleUseCase,
            DeleteScheduleUseCase deleteScheduleUseCase
    ) {
        this.createScheduleUseCase = createScheduleUseCase;
        this.deleteScheduleUseCase = deleteScheduleUseCase;
    }

    @PostMapping
    @SecurityRequirement(name = "bearerAuth")
    @Operation(
            summary = "Create an availability schedule slot",
            description = "Creates a future UTC availability slot (15 to 180 minutes) for a TUTOR without overlapping existing active slots."
    )
    @ApiResponses({
            @ApiResponse(
                    responseCode = "201",
                    description = "Schedule slot created",
                    content = @Content(
                            mediaType = "application/json",
                            schema = @Schema(implementation = ScheduleResponse.class),
                            examples = @ExampleObject(
                                    name = "CreatedScheduleSlot",
                                    value = """
                                            {
                                              "id": "660e8400-e29b-41d4-a716-446655440000",
                                              "tutorKeycloakId": "user-tutor-1",
                                              "serviceId": "550e8400-e29b-41d4-a716-446655440000",
                                              "startsAt": "2026-12-10T15:00:00Z",
                                              "endsAt": "2026-12-10T16:00:00Z",
                                              "status": "AVAILABLE",
                                              "createdAt": "2026-12-09T05:00:00Z",
                                              "updatedAt": "2026-12-09T05:00:00Z"
                                            }
                                            """
                            )
                    )
            ),
            @ApiResponse(responseCode = "400", description = "Missing serviceId, invalid duration (INVALID_SLOT_DURATION), time order, or past startsAt (SLOT_IN_PAST)"),
            @ApiResponse(responseCode = "403", description = "Only TUTOR service owners can create schedules"),
            @ApiResponse(responseCode = "404", description = "Referenced service not found"),
            @ApiResponse(responseCode = "409", description = "Schedule slot overlaps with an existing slot (SCHEDULE_OVERLAP)")
    })
    public ResponseEntity<ScheduleResponse> create(
            @AuthenticationPrincipal Jwt jwt,
            Authentication authentication,
            @io.swagger.v3.oas.annotations.parameters.RequestBody(
                    required = true,
                    content = @Content(
                            schema = @Schema(implementation = CreateScheduleRequest.class),
                            examples = @ExampleObject(
                                    name = "CreateUtcSlotExample",
                                    value = """
                                            {
                                              "serviceId": "550e8400-e29b-41d4-a716-446655440000",
                                              "startsAt": "2026-12-10T15:00:00Z",
                                              "endsAt": "2026-12-10T16:00:00Z"
                                            }
                                            """
                            )
                    )
            )
            @RequestBody CreateScheduleRequest request
    ) {
        ScheduleResponse created = createScheduleUseCase.execute(
                jwt.getSubject(),
                extractRoles(authentication),
                request.serviceId(),
                request.startsAt(),
                request.endsAt()
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @DeleteMapping("/{id}")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(
            summary = "Delete an availability schedule slot",
            description = "Deletes a schedule slot owned by the authenticated tutor."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Schedule slot deleted"),
            @ApiResponse(responseCode = "403", description = "Only the owner can delete this schedule slot"),
            @ApiResponse(responseCode = "404", description = "Schedule slot not found")
    })
    public ResponseEntity<Void> delete(
            @PathVariable UUID id,
            @AuthenticationPrincipal Jwt jwt,
            Authentication authentication
    ) {
        deleteScheduleUseCase.execute(id, jwt.getSubject(), extractRoles(authentication));
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/mine")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "List active availability slots for the authenticated tutor")
    public List<ScheduleResponse> mine(@AuthenticationPrincipal Jwt jwt) {
        return deleteScheduleUseCase.listMine(jwt.getSubject());
    }

    private static List<String> extractRoles(Authentication authentication) {
        if (authentication == null) {
            return List.of();
        }
        return authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .filter(role -> List.of("ROLE_STUDENT", "ROLE_TUTOR", "ROLE_ADMIN").contains(role))
                .map(role -> role.substring(5))
                .distinct()
                .sorted()
                .toList();
    }

    @Schema(description = "Payload to create a UTC availability schedule slot")
    public record CreateScheduleRequest(
            @Schema(example = "550e8400-e29b-41d4-a716-446655440000", requiredMode = Schema.RequiredMode.REQUIRED)
            UUID serviceId,
            @Schema(example = "2026-12-10T15:00:00Z") Instant startsAt,
            @Schema(example = "2026-12-10T16:00:00Z") Instant endsAt
    ) { }
}