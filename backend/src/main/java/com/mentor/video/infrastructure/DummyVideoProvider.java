package com.mentor.video.infrastructure;

import java.time.Instant;
import java.util.UUID;
import com.mentor.video.domain.VideoProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "mentor.video.provider", havingValue = "DUMMY")
public class DummyVideoProvider implements VideoProvider {
    public DummyVideoProvider(@Value("${mentor.video.provider}") String provider) {
        if (!"DUMMY".equals(provider)) {
            throw new IllegalArgumentException("DummyVideoProvider only supports VIDEO_PROVIDER=DUMMY");
        }
    }

    @Override public Room createRoom(UUID bookingId) {
        if (bookingId == null) throw new IllegalArgumentException("Booking id is required");
        return new Room("DUMMY", "dummy-" + bookingId, true, false);
    }

    @Override public String issueAccessToken(Room room, boolean host, Instant now, Instant closesAt) {
        throw new UnavailableException("Dummy rooms are not joinable", null);
    }
}
