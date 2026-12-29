package com.mentor.video.domain;

import java.time.Instant;
import java.util.UUID;

/** Port for the external video provider (ADR-009, ADR-031). Dummy rooms are not joinable. */
public interface VideoProvider {
    /** Returns the room of the booking. The same booking always gets the same room. */
    Room createRoom(UUID bookingId);

    /** Issues a temporary credential to enter a joinable room. */
    String issueAccessToken(Room room, boolean host, Instant now, Instant closesAt);

    record Room(String provider, String roomId, boolean testMode, boolean joinable) { }

    /** The provider is not configured or cannot issue access right now. */
    class UnavailableException extends RuntimeException {
        public UnavailableException(String message, Throwable cause) { super(message, cause); }
    }
}
