package com.mentor.services.application;

import java.util.ArrayList;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.ErrorResponseException;

public record PageDto<T>(
        List<T> content,
        int page,
        int size,
        long totalElements,
        int totalPages,
        boolean first,
        boolean last
) {
    public static final int MAX_PAGE_SIZE = 100;

    public static void validate(int page, int size) {
        List<FieldError> errors = new ArrayList<>();
        if (page < 0) {
            errors.add(new FieldError("page", "MIN_VALUE", "page must be greater than or equal to 0"));
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            errors.add(new FieldError("size", "OUT_OF_RANGE", "size must be between 1 and " + MAX_PAGE_SIZE));
        }
        if (!errors.isEmpty()) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.BAD_REQUEST,
                    "Invalid pagination parameters"
            );
            problem.setTitle("Validation error");
            problem.setProperty("code", "VALIDATION_ERROR");
            problem.setProperty("fieldErrors", errors);
            throw new ErrorResponseException(HttpStatus.BAD_REQUEST, problem, null);
        }
    }

    public static <T> PageDto<T> of(List<T> allItems, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, size);
        long totalElements = allItems.size();
        int totalPages = (int) Math.ceil((double) totalElements / safeSize);
        int fromIndex = Math.min(safePage * safeSize, allItems.size());
        int toIndex = Math.min(fromIndex + safeSize, allItems.size());
        List<T> content = allItems.subList(fromIndex, toIndex);
        boolean first = safePage == 0;
        boolean last = totalPages == 0 || safePage >= totalPages - 1;
        return new PageDto<>(content, safePage, safeSize, totalElements, totalPages, first, last);
    }
}
