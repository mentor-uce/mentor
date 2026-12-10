package com.mentor.services.application;

import com.mentor.services.domain.TutorService;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ServiceRepository {
    TutorService save(TutorService service);
    Optional<TutorService> findById(UUID id);
    List<TutorService> findAllByTutorKeycloakId(String tutorKeycloakId);
    List<TutorService> findAllActive();
    List<TutorService> searchActive(ServiceSearchCriteria criteria);
}