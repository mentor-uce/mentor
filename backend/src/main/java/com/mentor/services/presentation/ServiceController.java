package com.mentor.services.presentation;

import com.mentor.services.application.CreateServiceUseCase;
import com.mentor.services.application.GetServicesUseCase;
import com.mentor.services.application.PageDto;
import com.mentor.services.application.ServiceResponse;
import com.mentor.services.application.UpdateServiceUseCase;
import com.mentor.services.domain.ServiceModality;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/services")
@Tag(name = "Services", description = "Tutoring services management endpoints")
public class ServiceController {

    private final CreateServiceUseCase createServiceUseCase;
    private final UpdateServiceUseCase updateServiceUseCase;
    private final GetServicesUseCase getServicesUseCase;

    public ServiceController(
            CreateServiceUseCase createServiceUseCase,
            UpdateServiceUseCase updateServiceUseCase,
            GetServicesUseCase getServicesUseCase
    ) {
        this.createServiceUseCase = createServiceUseCase;
        this.updateServiceUseCase = updateServiceUseCase;
        this.getServicesUseCase = getServicesUseCase;
    }

    @PostMapping
    @SecurityRequirement(name = "bearerAuth")
    @Operation(
            summary = "Create a tutoring service",
            description = "Creates a new service for the authenticated TUTOR. Validates modality, duration (15-180 min), and pricing rules."
    )
    @ApiResponses({
            @ApiResponse(
                    responseCode = "201",
                    description = "Service created",
                    content = @Content(
                            mediaType = "application/json",
                            schema = @Schema(implementation = ServiceResponse.class),
                            examples = @ExampleObject(
                                    name = "CreatedVirtualService",
                                    value = """
                                            {
                                              "id": "550e8400-e29b-41d4-a716-446655440000",
                                              "tutor": {
                                                "id": "user-tutor-1",
                                                "fullName": "Tutor Ejemplo"
                                              },
                                              "title": "Cálculo Diferencial - Derivadas y Límites",
                                              "subject": "Cálculo",
                                              "description": "Sesión práctica de resolución de ejercicios y preparación de exámenes.",
                                              "modality": "VIRTUAL",
                                              "meetingPoint": null,
                                              "currency": "USD",
                                              "hourlyPriceCents": 0,
                                              "sessionPriceCents": 0,
                                              "durationMinutes": 60,
                                              "nextAvailableSlotAt": null,
                                              "freeSlotCount": 0,
                                              "createdAt": "2026-12-08T18:00:00Z",
                                              "updatedAt": "2026-12-08T18:00:00Z"
                                            }
                                            """
                            )
                    )
            ),
            @ApiResponse(responseCode = "400", description = "Invalid price, modality, or request fields"),
            @ApiResponse(responseCode = "403", description = "Only TUTOR users can create services")
    })
    public ResponseEntity<ServiceResponse> create(
            @AuthenticationPrincipal Jwt jwt,
            Authentication authentication,
            @io.swagger.v3.oas.annotations.parameters.RequestBody(
                    required = true,
                    content = @Content(
                            schema = @Schema(implementation = CreateServiceRequest.class),
                            examples = {
                                    @ExampleObject(
                                            name = "VirtualFreeSession",
                                            value = """
                                                    {
                                                      "title": "Cálculo Diferencial - Derivadas y Límites",
                                                      "subject": "Cálculo",
                                                      "description": "Sesión práctica de resolución de ejercicios y preparación de exámenes.",
                                                      "modality": "VIRTUAL",
                                                      "meetingPoint": null,
                                                      "hourlyPriceCents": 0,
                                                      "durationMinutes": 60
                                                    }
                                                    """
                                    ),
                                    @ExampleObject(
                                            name = "InPersonSession",
                                            value = """
                                                    {
                                                      "title": "Estructuras de Datos en Java",
                                                      "subject": "Programación",
                                                      "description": "Acompañamiento presencial en biblioteca de la facultad.",
                                                      "modality": "IN_PERSON",
                                                      "meetingPoint": "Biblioteca Central UCE - Mesa 4",
                                                      "hourlyPriceCents": 0,
                                                      "durationMinutes": 90
                                                    }
                                                    """
                                    )
                            }
                    )
            )
            @RequestBody CreateServiceRequest request
    ) {
        ServiceResponse created = createServiceUseCase.execute(
                jwt.getSubject(),
                extractRoles(authentication),
                request.title(),
                request.subject(),
                request.description(),
                request.modality(),
                request.meetingPoint(),
                request.hourlyPriceCents(),
                request.durationMinutes()
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(
            summary = "Update an existing tutoring service",
            description = "Updates a service owned by the authenticated tutor."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Service updated"),
            @ApiResponse(responseCode = "400", description = "Invalid price, modality, or request fields"),
            @ApiResponse(responseCode = "403", description = "Only the service owner can update this service"),
            @ApiResponse(responseCode = "404", description = "Service not found"),
            @ApiResponse(responseCode = "409", description = "Service already has scheduled slots (SERVICE_HAS_SCHEDULES)")
    })
    public ServiceResponse update(
            @PathVariable UUID id,
            @AuthenticationPrincipal Jwt jwt,
            @io.swagger.v3.oas.annotations.parameters.RequestBody(
                    required = true,
                    content = @Content(
                            schema = @Schema(implementation = UpdateServiceRequest.class),
                            examples = @ExampleObject(
                                    name = "UpdateServiceExample",
                                    value = """
                                            {
                                              "title": "Cálculo Diferencial - Repaso Final",
                                              "subject": "Cálculo",
                                              "description": "Resolución intensiva de problemas tipo examen.",
                                              "modality": "VIRTUAL",
                                              "meetingPoint": null,
                                              "hourlyPriceCents": 0,
                                              "durationMinutes": 45
                                            }
                                            """
                            )
                    )
            )
            @RequestBody UpdateServiceRequest request
    ) {
        return updateServiceUseCase.execute(
                id,
                jwt.getSubject(),
                request.title(),
                request.subject(),
                request.description(),
                request.modality(),
                request.meetingPoint(),
                request.hourlyPriceCents(),
                request.durationMinutes()
        );
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get service details by ID")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Service found"),
            @ApiResponse(responseCode = "404", description = "Service not found")
    })
    public ServiceResponse getById(@PathVariable UUID id) {
        return getServicesUseCase.getById(id);
    }

    @GetMapping("/mine")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "List services created by the authenticated tutor")
    public PageDto<ServiceResponse> getMine(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        return getServicesUseCase.getMine(jwt.getSubject(), page, size);
    }

    @GetMapping
    @Operation(summary = "List active tutoring services")
    public PageDto<ServiceResponse> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        return getServicesUseCase.getAllActive(page, size);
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

    @Schema(description = "Payload to create a tutoring service")
    public record CreateServiceRequest(
            @Schema(example = "Cálculo Diferencial - Derivadas y Límites") String title,
            @Schema(example = "Cálculo") String subject,
            @Schema(example = "Sesión práctica de resolución de ejercicios.") String description,
            @Schema(example = "VIRTUAL") ServiceModality modality,
            @Schema(example = "null", nullable = true) String meetingPoint,
            @Schema(example = "0") int hourlyPriceCents,
            @Schema(example = "60") int durationMinutes
    ) { }

    @Schema(description = "Payload to update an existing tutoring service")
    public record UpdateServiceRequest(
            @Schema(example = "Cálculo Diferencial - Repaso Final") String title,
            @Schema(example = "Cálculo") String subject,
            @Schema(example = "Resolución intensiva de problemas tipo examen.") String description,
            @Schema(example = "VIRTUAL") ServiceModality modality,
            @Schema(example = "null", nullable = true) String meetingPoint,
            @Schema(example = "0") int hourlyPriceCents,
            @Schema(example = "45") int durationMinutes
    ) { }
}