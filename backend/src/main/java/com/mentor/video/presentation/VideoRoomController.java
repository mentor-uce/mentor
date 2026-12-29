package com.mentor.video.presentation;

import com.mentor.video.application.GetVideoRoomUseCase;
import com.mentor.video.application.VideoRoomResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Tag(name = "Video", description = "Access to the external video room of a booking")
public class VideoRoomController {

    private final GetVideoRoomUseCase getVideoRoomUseCase;

    public VideoRoomController(GetVideoRoomUseCase getVideoRoomUseCase) {
        this.getVideoRoomUseCase = getVideoRoomUseCase;
    }

    @GetMapping("/api/v1/bookings/{id}/video-room")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(
            summary = "Get access to the video room",
            description = "Temporary access for the student and the tutor of a CONFIRMED virtual booking, from 10 minutes "
                    + "before the start to 15 minutes after the end. With ZOOM, joinUrl is null: join with the Zoom Video "
                    + "SDK using sessionName and accessToken."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Room ready"),
            @ApiResponse(responseCode = "403", description = "FORBIDDEN (not a participant)"),
            @ApiResponse(responseCode = "404", description = "NOT_FOUND"),
            @ApiResponse(responseCode = "409", description = "ROOM_NOT_AVAILABLE (outside the access window, in-person or not CONFIRMED)"),
            @ApiResponse(responseCode = "503", description = "ROOM_PROVISIONING or VIDEO_PROVIDER_UNAVAILABLE")
    })
    public VideoRoomResponse videoRoom(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return getVideoRoomUseCase.execute(jwt.getSubject(), id);
    }
}
