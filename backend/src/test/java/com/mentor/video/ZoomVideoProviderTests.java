package com.mentor.video;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.mentor.video.domain.VideoProvider;
import com.mentor.video.infrastructure.ZoomVideoProvider;
import com.nimbusds.jose.crypto.MACVerifier;
import com.nimbusds.jwt.SignedJWT;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class ZoomVideoProviderTests {

    private static final String SECRET = "test-only-secret-with-at-least-32-chars";
    private static final Instant NOW = Instant.parse("2026-12-28T15:00:00Z");

    private final ZoomVideoProvider provider = new ZoomVideoProvider("test-key", SECRET);

    @Test
    void signsTheClaimsRequiredByZoom() throws Exception {
        UUID bookingId = UUID.randomUUID();
        VideoProvider.Room room = provider.createRoom(bookingId);
        Instant closesAt = NOW.plusSeconds(4500);

        SignedJWT jwt = SignedJWT.parse(provider.issueAccessToken(room, true, NOW, closesAt));

        assertTrue(room.joinable());
        assertTrue(jwt.verify(new MACVerifier(SECRET)));
        assertEquals("HS256", jwt.getHeader().getAlgorithm().getName());
        var claims = jwt.getJWTClaimsSet();
        assertEquals("test-key", claims.getStringClaim("app_key"));
        assertEquals("mentor-" + bookingId, claims.getStringClaim("tpc"));
        assertEquals(1, claims.getIntegerClaim("role_type"));
        assertEquals(1, claims.getIntegerClaim("version"));
        assertEquals(NOW.minusSeconds(30), claims.getIssueTime().toInstant());
        assertEquals(closesAt, claims.getExpirationTime().toInstant());
    }

    @Test
    void theStudentIsAParticipantAndTheTokenLastsAtLeastThirtyMinutes() throws Exception {
        VideoProvider.Room room = provider.createRoom(UUID.randomUUID());

        var claims = SignedJWT.parse(provider.issueAccessToken(room, false, NOW, NOW.plusSeconds(60))).getJWTClaimsSet();

        assertEquals(0, claims.getIntegerClaim("role_type"));
        assertEquals(1800, claims.getExpirationTime().toInstant().getEpochSecond()
                - claims.getIssueTime().toInstant().getEpochSecond());
    }

    @Test
    void missingCredentialsOnlyFailWhenAccessIsRequested() {
        for (String[] pair : new String[][]{{"", ""}, {"test-key", ""}, {"", SECRET}}) {
            var unconfigured = new ZoomVideoProvider(pair[0], pair[1]);
            var room = unconfigured.createRoom(UUID.randomUUID());
            assertThrows(VideoProvider.UnavailableException.class,
                    () -> unconfigured.issueAccessToken(room, false, NOW, NOW.plusSeconds(3600)));
        }
    }
}
