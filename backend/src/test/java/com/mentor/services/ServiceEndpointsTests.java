package com.mentor.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mentor.schedules.application.GetServiceSchedulesUseCase;
import com.mentor.schedules.application.ScheduleRepository;
import com.mentor.schedules.application.ScheduleResponse;
import com.mentor.schedules.domain.ScheduleSlot;
import com.mentor.services.application.CreateServiceUseCase;
import com.mentor.services.application.FieldError;
import com.mentor.services.application.GetServicesUseCase;
import com.mentor.services.application.PageDto;
import com.mentor.services.application.ServiceRepository;
import com.mentor.services.application.ServiceResponse;
import com.mentor.services.application.ServiceSearchCriteria;
import com.mentor.services.application.UpdateServiceUseCase;
import com.mentor.services.domain.ServiceModality;
import com.mentor.services.domain.ServiceStatus;
import com.mentor.services.domain.TutorService;
import com.mentor.services.presentation.ServiceController;
import com.mentor.shared.infrastructure.PublicSettingsProperties;
import java.sql.ResultSet;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.springframework.test.web.servlet.result.MockMvcResultMatchers;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.ErrorResponseException;

class ServiceEndpointsTests {

    private ServiceRepository repository;
    private ScheduleRepository scheduleRepository;
    private PublicSettingsProperties settings;
    private Clock fixedClock;
    private JdbcClient jdbcClient;
    private CreateServiceUseCase createUseCase;
    private UpdateServiceUseCase updateUseCase;
    private GetServicesUseCase getServicesUseCase;
    private GetServiceSchedulesUseCase getServiceSchedulesUseCase;

    @SuppressWarnings("unchecked")
    @BeforeEach
    void setUp() {
        repository = mock(ServiceRepository.class);
        scheduleRepository = mock(ScheduleRepository.class);
        settings = mock(PublicSettingsProperties.class);
        fixedClock = Clock.fixed(Instant.parse("2026-12-09T14:00:00Z"), ZoneOffset.UTC);
        jdbcClient = mock(JdbcClient.class);

        when(settings.paidBookingsEnabled()).thenReturn(true);
        when(settings.maxHourlyPriceCents()).thenReturn(20000);
        when(repository.save(any(TutorService.class))).thenAnswer(inv -> inv.getArgument(0));

        JdbcClient.StatementSpec statementSpec = mock(JdbcClient.StatementSpec.class);
        JdbcClient.MappedQuerySpec<String> stringQuerySpec = mock(JdbcClient.MappedQuerySpec.class);
        when(jdbcClient.sql(anyString())).thenReturn(statementSpec);
        when(statementSpec.param(anyString(), any())).thenReturn(statementSpec);
        when(statementSpec.query(String.class)).thenReturn(stringQuerySpec);
        when(stringQuerySpec.optional()).thenReturn(Optional.of("Tutor Prueba"));

        JdbcClient.MappedQuerySpec<Integer> intQuerySpec = mock(JdbcClient.MappedQuerySpec.class);
        when(statementSpec.query(Integer.class)).thenReturn(intQuerySpec);
        when(intQuerySpec.optional()).thenReturn(Optional.of(0));

        JdbcClient.MappedQuerySpec<java.sql.Timestamp> tsQuerySpec = mock(JdbcClient.MappedQuerySpec.class);
        when(statementSpec.query(java.sql.Timestamp.class)).thenReturn(tsQuerySpec);
        when(tsQuerySpec.optional()).thenReturn(Optional.empty());

        when(statementSpec.query(any(RowMapper.class))).thenReturn(mock(JdbcClient.MappedQuerySpec.class));

        createUseCase = new CreateServiceUseCase(repository, settings, fixedClock, jdbcClient);
        updateUseCase = new UpdateServiceUseCase(repository, settings, fixedClock, jdbcClient);
        getServicesUseCase = new GetServicesUseCase(repository, jdbcClient, fixedClock);
        getServiceSchedulesUseCase = new GetServiceSchedulesUseCase(repository, scheduleRepository, fixedClock);
    }

    @Test
    void createsVirtualServiceWithNullMeetingPointAndContractFields() {
        ServiceResponse res = createUseCase.execute(
                "tutor-1",
                List.of("TUTOR"),
                "Álgebra Lineal - descripcion detallada para pruebas.",
                "Matemática - descripcion detallada para pruebas.",
                "Sesión de práctica — sesión de práctica detallada para estudiantes.",
                ServiceModality.VIRTUAL,
                "Ignorado en virtual",
                0,
                60
        );

        assertEquals("tutor-1", res.tutor().id());
        assertEquals("Tutor Prueba", res.tutor().fullName());
        assertEquals("USD", res.currency());
        assertEquals(0, res.hourlyPriceCents());
        assertEquals(0, res.sessionPriceCents());
        assertNull(res.meetingPoint());
    }

    @Test
    @SuppressWarnings("unchecked")
    void updateThrowsConflictWhenServiceHasSchedules() {
        UUID serviceId = UUID.randomUUID();
        TutorService existing = TutorService.create(
                "tutor-1",
                "Física - descripcion detallada para pruebas.",
                "Ciencias",
                "Repaso de contenidos y resolucion de ejercicios para el examen.",
                ServiceModality.VIRTUAL,
                null,
                1200,
                60,
                Instant.parse("2026-12-09T12:00:00Z")
        );
        when(repository.findById(serviceId)).thenReturn(Optional.of(existing));

        JdbcClient.StatementSpec statementSpec = mock(JdbcClient.StatementSpec.class);
        JdbcClient.MappedQuerySpec<Integer> intQuerySpec = mock(JdbcClient.MappedQuerySpec.class);
        when(jdbcClient.sql(anyString())).thenReturn(statementSpec);
        when(statementSpec.param(anyString(), any())).thenReturn(statementSpec);
        when(statementSpec.query(Integer.class)).thenReturn(intQuerySpec);
        when(intQuerySpec.optional()).thenReturn(Optional.of(2));

        ErrorResponseException ex = assertThrows(
                ErrorResponseException.class,
                () -> updateUseCase.execute(
                        serviceId,
                        "tutor-1",
                        "Física 2 - descripcion detallada para pruebas.",
                        "Ciencias",
                        "Repaso actualizado - descripcion detallada para pruebas.",
                        ServiceModality.VIRTUAL,
                        null,
                        1200,
                        60
                )
        );
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        assertEquals("SERVICE_HAS_SCHEDULES", ex.getBody().getProperties().get("code"));
    }

    @Test
    void ownerPausesAndPublishesAService() {
        TutorService service = existingService();
        when(repository.findById(service.id())).thenReturn(Optional.of(service));

        ServiceResponse paused = updateUseCase.changeStatus(service.id(), "tutor-1", null, ServiceStatus.PAUSED);
        assertEquals(ServiceStatus.PAUSED, paused.status());
        assertEquals(Instant.now(fixedClock), paused.updatedAt());

        ServiceResponse active = updateUseCase.changeStatus(service.id(), "tutor-1", null, ServiceStatus.ACTIVE);
        assertEquals(ServiceStatus.ACTIVE, active.status());
    }

    @Test
    void changeStatusRejectsAnotherTutorAndAMissingService() {
        TutorService service = existingService();
        when(repository.findById(service.id())).thenReturn(Optional.of(service));

        ErrorResponseException forbidden = assertThrows(
                ErrorResponseException.class,
                () -> updateUseCase.changeStatus(service.id(), "tutor-2", null, ServiceStatus.PAUSED)
        );
        assertEquals(HttpStatus.FORBIDDEN, forbidden.getStatusCode());
        assertEquals("NOT_SERVICE_OWNER", forbidden.getBody().getProperties().get("code"));

        ErrorResponseException missing = assertThrows(
                ErrorResponseException.class,
                () -> updateUseCase.changeStatus(UUID.randomUUID(), "tutor-1", null, ServiceStatus.PAUSED)
        );
        assertEquals(HttpStatus.NOT_FOUND, missing.getStatusCode());
        assertEquals("SERVICE_NOT_FOUND", missing.getBody().getProperties().get("code"));
        verify(repository, never()).save(any(TutorService.class));
    }

    private static TutorService existingService() {
        return TutorService.create(
                "tutor-1",
                "Calculus tutoring",
                "Calculus",
                "Practice session for first year students.",
                ServiceModality.VIRTUAL,
                null,
                0,
                60,
                Instant.parse("2026-12-09T12:00:00Z")
        );
    }

    @Test
    void searchServicesPassesNormalizedFiltersAndPaginatesResults() {
        TutorService older = new TutorService(
                UUID.fromString("11111111-1111-1111-1111-111111111111"),
                "tutor-1",
                "Álgebra Lineal - matrices y vectores",
                "Álgebra",
                "Resolución práctica de ejercicios de álgebra lineal.",
                ServiceModality.IN_PERSON,
                "Biblioteca Central",
                1000,
                60,
                true,
                Instant.parse("2026-12-08T10:00:00Z"),
                Instant.parse("2026-12-08T10:00:00Z")
        );
        TutorService newer = new TutorService(
                UUID.fromString("22222222-2222-2222-2222-222222222222"),
                "tutor-2",
                "Cálculo Diferencial - límites",
                "Cálculo",
                "Sesión guiada de límites y derivadas paso a paso.",
                ServiceModality.IN_PERSON,
                "Facultad de Ingeniería",
                500,
                60,
                true,
                Instant.parse("2026-12-09T10:00:00Z"),
                Instant.parse("2026-12-09T10:00:00Z")
        );
        when(repository.searchActive(any(ServiceSearchCriteria.class))).thenReturn(List.of(older, newer));

        Instant from = Instant.parse("2026-12-10T00:00:00Z");
        Instant to = Instant.parse("2026-12-12T23:59:59Z");
        PageDto<ServiceResponse> page = getServicesUseCase.searchActive(
                "student-1",
                "  ejercicios  ",
                "  Cálculo ",
                "PRESENCIAL",
                200,
                1500,
                from,
                to,
                "title,asc",
                0,
                1
        );

        ArgumentCaptor<ServiceSearchCriteria> captor = ArgumentCaptor.forClass(ServiceSearchCriteria.class);
        verify(repository).searchActive(captor.capture());
        ServiceSearchCriteria captured = captor.getValue();
        assertEquals("ejercicios", captured.query());
        assertEquals("Cálculo", captured.subject());
        assertEquals(ServiceModality.IN_PERSON, captured.modality());
        assertEquals(200, captured.minPriceCents());
        assertEquals(1500, captured.maxPriceCents());
        assertEquals(from, captured.availableFrom());
        assertEquals(to, captured.availableTo());
        assertEquals("title,asc", captured.sort());

        assertEquals(1, page.content().size());
        assertEquals(2, page.totalElements());
        assertEquals(2, page.totalPages());
        assertEquals(0, page.page());
        assertEquals(1, page.size());
        assertEquals("Álgebra Lineal - matrices y vectores", page.content().get(0).title());
    }

    @Test
    void searchServicesReturnsEmptyContentWhenPageExceedsTotal() {
        TutorService service = TutorService.create(
                "tutor-1",
                "Física General - cinemática y dinámica",
                "Física",
                "Resolución detallada de ejercicios de física básica.",
                ServiceModality.VIRTUAL,
                null,
                0,
                60,
                Instant.parse("2026-12-09T10:00:00Z")
        );
        when(repository.searchActive(any(ServiceSearchCriteria.class))).thenReturn(List.of(service));

        PageDto<ServiceResponse> page = getServicesUseCase.searchActive(
                "student-1", null, null, null, null, null, null, null, null, 3, 20
        );

        assertTrue(page.content().isEmpty());
        assertEquals(1, page.totalElements());
        assertEquals(1, page.totalPages());
        assertEquals(3, page.page());
    }

    @Test
    @SuppressWarnings("unchecked")
    void searchServicesRejectsInvalidFiltersAndPagination() {
        ErrorResponseException ex = assertThrows(
                ErrorResponseException.class,
                () -> getServicesUseCase.searchActive(
                        "student-1",
                        null,
                        null,
                        "HYBRID",
                        500,
                        100,
                        Instant.parse("2026-12-12T00:00:00Z"),
                        Instant.parse("2026-12-10T00:00:00Z"),
                        "unknown,asc",
                        -1,
                        101
                )
        );

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertEquals("VALIDATION_ERROR", ex.getBody().getProperties().get("code"));
        List<FieldError> fieldErrors = (List<FieldError>) ex.getBody().getProperties().get("fieldErrors");
        assertNotNull(fieldErrors);
        assertTrue(fieldErrors.stream().anyMatch(e -> "page".equals(e.field())));
        assertTrue(fieldErrors.stream().anyMatch(e -> "size".equals(e.field())));
        assertTrue(fieldErrors.stream().anyMatch(e -> "modality".equals(e.field())));
        assertTrue(fieldErrors.stream().anyMatch(e -> "minPriceCents".equals(e.field())));
        assertTrue(fieldErrors.stream().anyMatch(e -> "availableFrom".equals(e.field())));
        assertTrue(fieldErrors.stream().anyMatch(e -> "sort".equals(e.field())));
    }

    @Test
    void listsAvailableFutureSchedulesForServiceInPageOrder() {
        UUID serviceId = UUID.randomUUID();
        TutorService service = new TutorService(
                serviceId,
                "tutor-1",
                "Programación Java - orientación a objetos",
                "Programación",
                "Práctica guiada de programación orientada a objetos en Java.",
                ServiceModality.VIRTUAL,
                null,
                0,
                60,
                true,
                Instant.parse("2026-12-09T10:00:00Z"),
                Instant.parse("2026-12-09T10:00:00Z")
        );
        when(repository.findById(serviceId)).thenReturn(Optional.of(service));

        ScheduleSlot slot1 = new ScheduleSlot(
                UUID.randomUUID(),
                "tutor-1",
                serviceId,
                Instant.parse("2026-12-10T15:00:00Z"),
                Instant.parse("2026-12-10T16:00:00Z"),
                true,
                Instant.parse("2026-12-09T12:00:00Z"),
                Instant.parse("2026-12-09T12:00:00Z")
        );
        ScheduleSlot slot2 = new ScheduleSlot(
                UUID.randomUUID(),
                "tutor-1",
                serviceId,
                Instant.parse("2026-12-11T15:00:00Z"),
                Instant.parse("2026-12-11T16:00:00Z"),
                true,
                Instant.parse("2026-12-09T12:00:00Z"),
                Instant.parse("2026-12-09T12:00:00Z")
        );
        when(scheduleRepository.findAvailableByServiceId(serviceId, Instant.now(fixedClock)))
                .thenReturn(List.of(slot1, slot2));

        PageDto<ScheduleResponse> result = getServiceSchedulesUseCase.execute(serviceId, 0, 1);

        assertEquals(2, result.totalElements());
        assertEquals(2, result.totalPages());
        assertEquals(1, result.content().size());
        ScheduleResponse first = result.content().get(0);
        assertEquals(slot1.id(), first.id());
        assertEquals(serviceId, first.serviceId());
        assertEquals(Instant.parse("2026-12-10T15:00:00Z"), first.startsAt());
        assertEquals(Instant.parse("2026-12-10T16:00:00Z"), first.endsAt());
        assertEquals("AVAILABLE", first.status());
    }

    @Test
    void listServiceSchedulesThrowsNotFoundForMissingService() {
        UUID missingId = UUID.randomUUID();
        when(repository.findById(missingId)).thenReturn(Optional.empty());

        ErrorResponseException ex = assertThrows(
                ErrorResponseException.class,
                () -> getServiceSchedulesUseCase.execute(missingId, 0, 20)
        );
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
        assertEquals("SERVICE_NOT_FOUND", ex.getBody().getProperties().get("code"));
    }

    @Test
    void serviceControllerExposesSearchFiltersAndSchedulesEndpoints() throws Exception {
        UUID serviceId = UUID.fromString("33333333-3333-3333-3333-333333333333");
        TutorService service = new TutorService(
                serviceId,
                "tutor-1",
                "Cálculo Integral - técnicas",
                "Cálculo",
                "Integración por partes y fracciones parciales con práctica guiada.",
                ServiceModality.VIRTUAL,
                null,
                400,
                60,
                true,
                Instant.parse("2026-12-09T10:00:00Z"),
                Instant.parse("2026-12-09T10:00:00Z")
        );
        when(repository.searchActive(any(ServiceSearchCriteria.class))).thenReturn(List.of(service));
        when(repository.findById(serviceId)).thenReturn(Optional.of(service));

        UUID slotId = UUID.fromString("44444444-4444-4444-4444-444444444444");
        ScheduleSlot slot = new ScheduleSlot(
                slotId,
                "tutor-1",
                serviceId,
                Instant.parse("2026-12-10T15:00:00Z"),
                Instant.parse("2026-12-10T16:00:00Z"),
                true,
                Instant.parse("2026-12-09T12:00:00Z"),
                Instant.parse("2026-12-09T12:00:00Z")
        );
        when(scheduleRepository.findAvailableByServiceId(serviceId, Instant.now(fixedClock)))
                .thenReturn(List.of(slot));

        MockMvc mockMvc = MockMvcBuilders.standaloneSetup(
                new ServiceController(createUseCase, updateUseCase, getServicesUseCase, getServiceSchedulesUseCase)
        ).build();

        mockMvc.perform(MockMvcRequestBuilders.get("/api/v1/services")
                        .param("subject", "Cálculo")
                        .param("modality", "VIRTUAL")
                        .param("page", "0")
                        .param("size", "6"))
                .andExpect(MockMvcResultMatchers.status().isOk())
                .andExpect(MockMvcResultMatchers.jsonPath("$.content[0].id").value(serviceId.toString()))
                .andExpect(MockMvcResultMatchers.jsonPath("$.totalElements").value(1))
                .andExpect(MockMvcResultMatchers.jsonPath("$.page").value(0))
                .andExpect(MockMvcResultMatchers.jsonPath("$.size").value(6));

        mockMvc.perform(MockMvcRequestBuilders.get("/api/v1/services/{id}/schedules", serviceId))
                .andExpect(MockMvcResultMatchers.status().isOk())
                .andExpect(MockMvcResultMatchers.jsonPath("$.content[0].id").value(slotId.toString()))
                .andExpect(MockMvcResultMatchers.jsonPath("$.content[0].serviceId").value(serviceId.toString()))
                .andExpect(MockMvcResultMatchers.jsonPath("$.content[0].startsAt").value("2026-12-10T15:00:00Z"))
                .andExpect(MockMvcResultMatchers.jsonPath("$.content[0].endsAt").value("2026-12-10T16:00:00Z"))
                .andExpect(MockMvcResultMatchers.jsonPath("$.content[0].status").value("AVAILABLE"));
    }

    @Test
    void meetingPointIsReturnedOnlyToTheOwnerTutor() throws Exception {
        TutorService service = TutorService.create(
                "tutor-1",
                "Calculus tutoring",
                "Calculus",
                "Practice session for first year students.",
                ServiceModality.IN_PERSON,
                "Central Library",
                0,
                60,
                Instant.parse("2026-12-09T10:00:00Z")
        );
        when(repository.findById(service.id())).thenReturn(Optional.of(service));
        when(repository.searchActive(any(ServiceSearchCriteria.class))).thenReturn(List.of(service));
        MockMvc mockMvc = MockMvcBuilders.standaloneSetup(
                new ServiceController(createUseCase, updateUseCase, getServicesUseCase, getServiceSchedulesUseCase)
        ).build();

        for (String actor : List.of("tutor-1", "tutor-2", "student-1")) {
            String expected = actor.equals("tutor-1") ? "Central Library" : null;
            TestingAuthenticationToken user = new TestingAuthenticationToken(actor, null);

            mockMvc.perform(MockMvcRequestBuilders.get("/api/v1/services/{id}", service.id()).principal(user))
                    .andExpect(MockMvcResultMatchers.status().isOk())
                    .andExpect(MockMvcResultMatchers.jsonPath("$.meetingPoint").value(expected));
            mockMvc.perform(MockMvcRequestBuilders.get("/api/v1/services").principal(user))
                    .andExpect(MockMvcResultMatchers.status().isOk())
                    .andExpect(MockMvcResultMatchers.jsonPath("$.content[0].meetingPoint").value(expected));
        }
    }

    @Test
    @SuppressWarnings("unchecked")
    void resolvesTutorNameFromMentorUsersAndFallsBackToJwtNameWhenMissing() {
        JdbcClient.StatementSpec emptySpec = mock(JdbcClient.StatementSpec.class);
        JdbcClient.MappedQuerySpec<String> emptyQuery = mock(JdbcClient.MappedQuerySpec.class);
        when(jdbcClient.sql("SELECT full_name FROM mentor_users WHERE keycloak_id = :id")).thenReturn(emptySpec);
        when(emptySpec.param(anyString(), any())).thenReturn(emptySpec);
        when(emptySpec.query(String.class)).thenReturn(emptyQuery);
        when(emptyQuery.optional()).thenReturn(Optional.empty());

        ServiceResponse res = createUseCase.execute(
                "a81aa485-360e-4452-a308-ac68e26d00fc",
                "Local Tutor",
                List.of("TUTOR"),
                "Cálculo Integral - tutoría personalizada.",
                "Matemática",
                "Resolución de ejercicios paso a paso para estudiantes.",
                ServiceModality.VIRTUAL,
                null,
                0,
                60
        );

        assertEquals("a81aa485-360e-4452-a308-ac68e26d00fc", res.tutor().id());
        assertEquals("Local Tutor", res.tutor().fullName());
    }
}