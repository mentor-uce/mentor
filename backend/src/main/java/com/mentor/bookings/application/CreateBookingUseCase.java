package com.mentor.bookings.application;

import com.mentor.bookings.domain.Booking;
import com.mentor.schedules.application.ScheduleRepository;
import com.mentor.schedules.domain.ScheduleSlot;
import com.mentor.services.application.FieldError;
import com.mentor.services.application.ServiceRepository;
import com.mentor.services.domain.TutorService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.ErrorResponseException;

@Service
public class CreateBookingUseCase {

    private final BookingRepository bookingRepository;
    private final ServiceRepository serviceRepository;
    private final ScheduleRepository scheduleRepository;
    private final Clock clock;

    public CreateBookingUseCase(
            BookingRepository bookingRepository,
            ServiceRepository serviceRepository,
            ScheduleRepository scheduleRepository,
            Clock clock
    ) {
        this.bookingRepository = bookingRepository;
        this.serviceRepository = serviceRepository;
        this.scheduleRepository = scheduleRepository;
        this.clock = clock;
    }

    @Transactional
    public BookingResponse execute(
            String actorKeycloakId,
            List<String> roles,
            String idempotencyKeyHeader,
            UUID serviceId,
            UUID slotId,
            String note
    ) {
        UUID idempotencyKey = parseIdempotencyKey(idempotencyKeyHeader);

        if (!roles.contains("STUDENT")) {
            throw problem(HttpStatus.FORBIDDEN, "Forbidden", "Only users with STUDENT role can create bookings", "FORBIDDEN");
        }

        validateBody(serviceId, slotId, note);
        String cleanNote = note == null || note.isBlank() ? null : note.trim();
        String requestHash = hash(serviceId, slotId, cleanNote);
        Instant now = Instant.now(clock);

        boolean isNewKey = bookingRepository.claimIdempotencyKey(actorKeycloakId, idempotencyKey, requestHash, now);
        if (!isNewKey) {
            return replay(actorKeycloakId, idempotencyKey, requestHash);
        }

        TutorService service = serviceRepository.findById(serviceId)
                .orElseThrow(() -> problem(HttpStatus.NOT_FOUND, "Not found", "Service not found", "NOT_FOUND"));

        if (service.tutorKeycloakId().equals(actorKeycloakId)) {
            throw problem(HttpStatus.FORBIDDEN, "Forbidden", "You cannot book your own service", "CANNOT_BOOK_OWN_SERVICE");
        }
        if (!service.active()) {
            throw problem(HttpStatus.BAD_REQUEST, "Service not available", "The service is not available", "SERVICE_NOT_AVAILABLE");
        }
        if (service.hourlyPriceCents() > 0) {
            throw problem(HttpStatus.BAD_REQUEST, "Paid bookings disabled",
                    "Paid bookings are not enabled yet", "PAID_BOOKINGS_DISABLED");
        }

        ScheduleSlot slot = scheduleRepository.findById(slotId)
                .orElseThrow(() -> problem(HttpStatus.NOT_FOUND, "Not found", "Slot not found", "NOT_FOUND"));

        if (!slot.active()) {
            throw problem(HttpStatus.NOT_FOUND, "Not found", "Slot not found", "NOT_FOUND");
        }
        if (!serviceId.equals(slot.serviceId())) {
            throw problem(HttpStatus.BAD_REQUEST, "Slot mismatch",
                    "The slot does not belong to the service", "SLOT_SERVICE_MISMATCH");
        }
        if (slot.startAt().isBefore(now)) {
            throw problem(HttpStatus.BAD_REQUEST, "Invalid slot", "The slot is in the past", "SLOT_IN_PAST");
        }
        long slotMinutes = Duration.between(slot.startAt(), slot.endAt()).toMinutes();
        if (slotMinutes != service.durationMinutes()) {
            throw problem(HttpStatus.BAD_REQUEST, "Slot duration mismatch",
                    "The slot duration does not match the service duration", "SLOT_DURATION_MISMATCH");
        }

        if (bookingRepository.existsConfirmedForSlot(slotId)) {
            throw problem(HttpStatus.CONFLICT, "Slot taken", "The slot is already confirmed for another booking", "SLOT_TAKEN");
        }
        if (bookingRepository.existsActiveForStudentAndSlot(actorKeycloakId, slotId)) {
            throw problem(HttpStatus.CONFLICT, "Duplicate booking",
                    "You already have an active booking for this slot", "DUPLICATE_BOOKING");
        }

        Booking booking = Booking.requestFree(
                serviceId,
                slotId,
                actorKeycloakId,
                service.tutorKeycloakId(),
                slot.startAt(),
                slot.endAt(),
                cleanNote,
                now
        );
        Booking saved;
        try {
            saved = bookingRepository.save(booking);
        } catch (DuplicateKeyException concurrentRequest) {
            // Two requests of the same student for the same slot with different Idempotency-Keys ran at once:
            // the unique index uq_bookings_student_slot_active let only one through.
            throw problem(HttpStatus.CONFLICT, "Duplicate booking",
                    "You already have an active booking for this slot", "DUPLICATE_BOOKING");
        }
        bookingRepository.attachBookingToIdempotencyKey(actorKeycloakId, idempotencyKey, saved.id());
        return BookingResponse.from(saved);
    }

    private BookingResponse replay(String actorKeycloakId, UUID key, String requestHash) {
        BookingRepository.IdempotencyRecord record = bookingRepository
                .findIdempotencyRecord(actorKeycloakId, key)
                .orElseThrow(() -> problem(HttpStatus.CONFLICT, "Request in progress",
                        "A request with this Idempotency-Key is still being processed", "REQUEST_IN_PROGRESS"));

        if (!record.requestHash().equals(requestHash)) {
            throw problem(HttpStatus.CONFLICT, "Idempotency key reused",
                    "This Idempotency-Key was already used with a different payload", "IDEMPOTENCY_KEY_REUSED");
        }
        if (record.bookingId() == null) {
            throw problem(HttpStatus.CONFLICT, "Request in progress",
                    "A request with this Idempotency-Key is still being processed", "REQUEST_IN_PROGRESS");
        }
        return bookingRepository.findById(record.bookingId())
                .map(BookingResponse::from)
                .orElseThrow(() -> problem(HttpStatus.CONFLICT, "Request in progress",
                        "A request with this Idempotency-Key is still being processed", "REQUEST_IN_PROGRESS"));
    }

    private static UUID parseIdempotencyKey(String header) {
        if (header == null || header.isBlank()) {
            throw problem(HttpStatus.BAD_REQUEST, "Idempotency key required",
                    "The Idempotency-Key header is required", "IDEMPOTENCY_KEY_REQUIRED");
        }
        try {
            return UUID.fromString(header.trim());
        } catch (IllegalArgumentException ex) {
            ErrorResponseException error = problem(HttpStatus.BAD_REQUEST, "Validation error",
                    "Idempotency-Key must be a valid UUID", "VALIDATION_ERROR");
            error.getBody().setProperty("fieldErrors", List.of(
                    new FieldError("Idempotency-Key", "INVALID", "Idempotency-Key must be a valid UUID")
            ));
            throw error;
        }
    }

    private static void validateBody(UUID serviceId, UUID slotId, String note) {
        java.util.ArrayList<FieldError> errors = new java.util.ArrayList<>();
        if (serviceId == null) {
            errors.add(new FieldError("serviceId", "REQUIRED", "serviceId is required"));
        }
        if (slotId == null) {
            errors.add(new FieldError("slotId", "REQUIRED", "slotId is required"));
        }
        if (note != null && note.length() > Booking.MAX_NOTE_LENGTH) {
            errors.add(new FieldError("note", "MAX_LENGTH", "note must be at most 500 characters"));
        }
        if (!errors.isEmpty()) {
            ErrorResponseException error = problem(HttpStatus.BAD_REQUEST, "Validation error",
                    "Request validation failed", "VALIDATION_ERROR");
            error.getBody().setProperty("fieldErrors", errors);
            throw error;
        }
    }

    private static String hash(UUID serviceId, UUID slotId, String note) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            String canonical = serviceId + "|" + slotId + "|" + (note == null ? "" : note);
            return HexFormat.of().formatHex(digest.digest(canonical.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is not available", ex);
        }
    }

    private static ErrorResponseException problem(HttpStatus status, String title, String detail, String code) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setTitle(title);
        problem.setProperty("code", code);
        return new ErrorResponseException(status, problem, null);
    }
}
