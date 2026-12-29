package com.mentor.video.application;

import com.mentor.bookings.application.BookingRepository;
import com.mentor.bookings.domain.Booking;
import com.mentor.bookings.domain.BookingStatus;
import com.mentor.services.application.ServiceRepository;
import com.mentor.services.domain.ServiceModality;
import com.mentor.video.domain.VideoProvider;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Service;
import org.springframework.web.ErrorResponseException;

/** Gives the two participants of a confirmed virtual booking temporary access to its room (contract 04.05, 2.4). */
@Service
public class GetVideoRoomUseCase {

    private static final Logger log = LoggerFactory.getLogger(GetVideoRoomUseCase.class);

    /** Access window of ADR-031. */
    static final Duration OPENS_BEFORE_START = Duration.ofMinutes(10);
    static final Duration CLOSES_AFTER_END = Duration.ofMinutes(15);

    private final BookingRepository bookingRepository;
    private final ServiceRepository serviceRepository;
    private final VideoProvider videoProvider;
    private final Clock clock;

    public GetVideoRoomUseCase(
            BookingRepository bookingRepository,
            ServiceRepository serviceRepository,
            VideoProvider videoProvider,
            Clock clock
    ) {
        this.bookingRepository = bookingRepository;
        this.serviceRepository = serviceRepository;
        this.videoProvider = videoProvider;
        this.clock = clock;
    }

    public VideoRoomResponse execute(String actorKeycloakId, UUID bookingId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Not found", "Booking not found", "NOT_FOUND"));

        if (!booking.isParticipant(actorKeycloakId)) {
            throw error(HttpStatus.FORBIDDEN, "Forbidden",
                    "Only the student or the tutor can enter this room", "FORBIDDEN");
        }

        Instant now = Instant.now(clock);
        Instant opensAt = booking.startsAt().minus(OPENS_BEFORE_START);
        Instant closesAt = booking.endsAt().plus(CLOSES_AFTER_END);
        if (booking.status() != BookingStatus.CONFIRMED || !isVirtual(booking)
                || now.isBefore(opensAt) || !now.isBefore(closesAt)) {
            throw error(HttpStatus.CONFLICT, "Room not available",
                    "The room only opens for confirmed virtual sessions, from 10 minutes before the start "
                            + "to 15 minutes after the end", "ROOM_NOT_AVAILABLE");
        }

        try {
            VideoProvider.Room room = videoProvider.createRoom(booking.id());
            if (!room.joinable()) {
                throw error(HttpStatus.SERVICE_UNAVAILABLE, "Room provisioning",
                        "The room is not ready yet", "ROOM_PROVISIONING");
            }
            String token = videoProvider.issueAccessToken(room, booking.isTutor(actorKeycloakId), now, closesAt);
            return new VideoRoomResponse(booking.id(), room.provider(), "READY", null, room.roomId(), token,
                    opensAt, closesAt);
        } catch (VideoProvider.UnavailableException ex) {
            log.warn("Video provider unavailable: {}", ex.getMessage());
            throw error(HttpStatus.SERVICE_UNAVAILABLE, "Video provider unavailable",
                    "The video provider is not available right now", "VIDEO_PROVIDER_UNAVAILABLE");
        }
    }

    private boolean isVirtual(Booking booking) {
        return serviceRepository.findById(booking.serviceId())
                .filter(service -> service.modality() == ServiceModality.VIRTUAL)
                .isPresent();
    }

    private static ErrorResponseException error(HttpStatus status, String title, String detail, String code) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setTitle(title);
        problem.setProperty("code", code);
        return new ErrorResponseException(status, problem, null);
    }
}
