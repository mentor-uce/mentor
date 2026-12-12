package com.mentor.bookings.application;

import com.mentor.bookings.domain.BookingStatus;
import com.mentor.services.application.FieldError;
import com.mentor.services.application.PageDto;
import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Service;
import org.springframework.web.ErrorResponseException;

@Service
public class GetMyBookingsUseCase {

    private final BookingRepository repository;

    public GetMyBookingsUseCase(BookingRepository repository) {
        this.repository = repository;
    }

    public PageDto<BookingResponse> execute(
            String actorKeycloakId,
            List<String> roles,
            String roleParam,
            String statusParam,
            int page,
            int size
    ) {
        PageDto.validate(page, size);
        boolean asTutor = resolveAsTutor(roles, roleParam);
        BookingStatus status = parseStatus(statusParam);

        long total = repository.countByParticipant(actorKeycloakId, asTutor, status);
        List<BookingResponse> content = repository
                .findByParticipant(actorKeycloakId, asTutor, status, size, page * size).stream()
                .map(BookingResponse::from)
                .toList();

        int totalPages = (int) Math.ceil((double) total / size);
        boolean last = totalPages == 0 || page >= totalPages - 1;
        return new PageDto<>(content, page, size, total, totalPages, page == 0, last);
    }

    /** Defaults to STUDENT; to TUTOR only when the account has no STUDENT role. */
    private static boolean resolveAsTutor(List<String> roles, String roleParam) {
        if (roleParam == null || roleParam.isBlank()) {
            if (roles.contains("STUDENT")) {
                return false;
            }
            if (roles.contains("TUTOR")) {
                return true;
            }
            throw forbidden();
        }
        String role = roleParam.trim().toUpperCase(Locale.ROOT);
        if (!role.equals("STUDENT") && !role.equals("TUTOR")) {
            throw validation("role", "INVALID", "role must be STUDENT or TUTOR");
        }
        if (!roles.contains(role)) {
            throw forbidden();
        }
        return role.equals("TUTOR");
    }

    private static BookingStatus parseStatus(String statusParam) {
        if (statusParam == null || statusParam.isBlank()) {
            return null;
        }
        try {
            return BookingStatus.valueOf(statusParam.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw validation("status", "INVALID",
                    "status must be one of PENDING, CONFIRMED, REJECTED, EXPIRED, CANCELLED, NO_SHOW, COMPLETED");
        }
    }

    private static ErrorResponseException validation(String field, String code, String message) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Request validation failed");
        problem.setTitle("Validation error");
        problem.setProperty("code", "VALIDATION_ERROR");
        problem.setProperty("fieldErrors", List.of(new FieldError(field, code, message)));
        return new ErrorResponseException(HttpStatus.BAD_REQUEST, problem, null);
    }

    private static ErrorResponseException forbidden() {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.FORBIDDEN, "You do not have the role required to list these bookings");
        problem.setTitle("Forbidden");
        problem.setProperty("code", "FORBIDDEN");
        return new ErrorResponseException(HttpStatus.FORBIDDEN, problem, null);
    }

}
