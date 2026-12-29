package com.mentor.video.application;

import java.time.Instant;
import java.util.UUID;

/**
 * Temporary access to the room of a booking. Zoom Video SDK has no join link: joinUrl is null and the
 * client joins with sessionName and accessToken.
 */
public record VideoRoomResponse(
        UUID bookingId,
        String provider,
        String status,
        String joinUrl,
        String sessionName,
        String accessToken,
        Instant opensAt,
        Instant closesAt
) { }
