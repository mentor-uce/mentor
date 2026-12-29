package com.mentor.video.infrastructure;

import com.mentor.video.domain.VideoProvider;
import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JOSEObjectType;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * Zoom Video SDK adapter (ADR-031). Zoom creates the session when the first participant joins, so there
 * is no call to Zoom here: the backend only signs the JWT that lets a participant enter.
 * See https://developers.zoom.us/docs/video-sdk/auth/
 */
@Component
@ConditionalOnProperty(name = "mentor.video.provider", havingValue = "ZOOM")
public class ZoomVideoProvider implements VideoProvider {
    /** Tolerates small clock differences with Zoom, as in the official sample. */
    private static final Duration CLOCK_SKEW = Duration.ofSeconds(30);
    /** Zoom rejects tokens that expire less than 1800 seconds after being issued. */
    private static final Duration MIN_TOKEN_LIFETIME = Duration.ofMinutes(30);

    private final String sdkKey;
    private final String sdkSecret;

    public ZoomVideoProvider(
            @Value("${mentor.video.zoom.sdk-key:}") String sdkKey,
            @Value("${mentor.video.zoom.sdk-secret:}") String sdkSecret
    ) {
        this.sdkKey = sdkKey;
        this.sdkSecret = sdkSecret;
    }

    @Override public Room createRoom(UUID bookingId) {
        if (bookingId == null) throw new IllegalArgumentException("Booking id is required");
        return new Room("ZOOM", "mentor-" + bookingId, false, true);
    }

    @Override public String issueAccessToken(Room room, boolean host, Instant now, Instant closesAt) {
        // The application must start without credentials, so they are checked on use.
        if (sdkKey.isBlank() || sdkSecret.isBlank()) {
            throw new UnavailableException("Zoom Video SDK credentials are not configured", null);
        }
        Instant issuedAt = now.minus(CLOCK_SKEW);
        Instant minExpiration = issuedAt.plus(MIN_TOKEN_LIFETIME);
        Instant expiresAt = closesAt.isAfter(minExpiration) ? closesAt : minExpiration;
        var claims = new JWTClaimsSet.Builder()
                .claim("app_key", sdkKey)
                .claim("tpc", room.roomId())
                .claim("role_type", host ? 1 : 0)
                .claim("version", 1)
                .issueTime(Date.from(issuedAt))
                .expirationTime(Date.from(expiresAt))
                .build();
        try {
            var jwt = new SignedJWT(
                    new JWSHeader.Builder(JWSAlgorithm.HS256).type(JOSEObjectType.JWT).build(), claims);
            jwt.sign(new MACSigner(sdkSecret));
            return jwt.serialize();
        } catch (JOSEException ex) {
            throw new UnavailableException("The Zoom Video SDK token could not be signed", ex);
        }
    }
}
