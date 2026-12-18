package com.mentor.services.application;

import com.mentor.services.domain.ServiceModality;
import java.time.Instant;

/** Search, filter, and sort criteria for active tutoring services. */
public record ServiceSearchCriteria(
        String query,
        String subject,
        ServiceModality modality,
        Integer minPriceCents,
        Integer maxPriceCents,
        Instant availableFrom,
        Instant availableTo,
        String sort,
        Instant now
) { }
