package com.mentor.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.mentor.services.application.CreateServiceUseCase;
import com.mentor.services.application.ServiceRepository;
import com.mentor.services.application.ServiceResponse;
import com.mentor.services.application.UpdateServiceUseCase;
import com.mentor.services.domain.ServiceModality;
import com.mentor.services.domain.TutorService;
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
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.ErrorResponseException;

class ServiceEndpointsTests {

    private ServiceRepository repository;
    private PublicSettingsProperties settings;
    private Clock fixedClock;
    private JdbcClient jdbcClient;
    private CreateServiceUseCase createUseCase;
    private UpdateServiceUseCase updateUseCase;

    @SuppressWarnings("unchecked")
    @BeforeEach
    void setUp() {
        repository = mock(ServiceRepository.class);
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
}