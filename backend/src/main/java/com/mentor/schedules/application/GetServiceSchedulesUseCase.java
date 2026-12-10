package com.mentor.schedules.application;

import com.mentor.services.application.PageDto;
import com.mentor.services.application.ServiceRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Service;
import org.springframework.web.ErrorResponseException;

/** Lists future AVAILABLE schedule slots belonging to a tutoring service. */
@Service
public class GetServiceSchedulesUseCase {

    private final ServiceRepository serviceRepository;
    private final ScheduleRepository scheduleRepository;
    private final Clock clock;

    public GetServiceSchedulesUseCase(
            ServiceRepository serviceRepository,
            ScheduleRepository scheduleRepository,
            Clock clock
    ) {
        this.serviceRepository = serviceRepository;
        this.scheduleRepository = scheduleRepository;
        this.clock = clock;
    }

    public PageDto<ScheduleResponse> execute(UUID serviceId, int page, int size) {
        PageDto.validate(page, size);

        if (serviceRepository.findById(serviceId).isEmpty()) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.NOT_FOUND,
                    "Service not found"
            );
            problem.setTitle("Not found");
            problem.setProperty("code", "SERVICE_NOT_FOUND");
            throw new ErrorResponseException(HttpStatus.NOT_FOUND, problem, null);
        }

        Instant now = Instant.now(clock);
        List<ScheduleResponse> items = scheduleRepository.findAvailableByServiceId(serviceId, now).stream()
                .map(ScheduleResponse::from)
                .toList();
        return PageDto.of(items, page, size);
    }
}
