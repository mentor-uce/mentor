package com.mentor.services.application;

import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Service;
import org.springframework.web.ErrorResponseException;

@Service
public class GetServicesUseCase {

    private final ServiceRepository repository;

    public GetServicesUseCase(ServiceRepository repository) {
        this.repository = repository;
    }

    public ServiceResponse getById(UUID id) {
        return repository.findById(id)
                .map(ServiceResponse::from)
                .orElseThrow(() -> {
                    ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                            HttpStatus.NOT_FOUND,
                            "Service not found"
                    );
                    problem.setTitle("Not found");
                    problem.setProperty("code", "SERVICE_NOT_FOUND");
                    return new ErrorResponseException(HttpStatus.NOT_FOUND, problem, null);
                });
    }

    public List<ServiceResponse> getMine(String tutorKeycloakId) {
        return repository.findAllByTutorKeycloakId(tutorKeycloakId).stream()
                .map(ServiceResponse::from)
                .toList();
    }

    public List<ServiceResponse> getAllActive() {
        return repository.findAllActive().stream()
                .map(ServiceResponse::from)
                .toList();
    }
}