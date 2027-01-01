/**
 * Session port: booking detail (`GET /bookings/{id}`) and the external video room
 * (`GET /bookings/{id}/video-room`, contract 04.05 section 2.4, MEN-227).
 */
import type { BookingResponse } from './bookingsPort';

/** `VideoRoomResponseDto`; the endpoint only answers 200 when the room is READY. */
export interface VideoRoomResponse {
  readonly bookingId: string;
  /** Identifier of the integration chosen for the external provider. */
  readonly provider: string;
  readonly status: 'READY';
  /** Zoom Video SDK session name (topic) to pass to `client.join`. */
  readonly sessionName: string;
  /** Short-lived Video SDK JWT to pass to `client.join`. Never put it in a URL. */
  readonly accessToken: string;
  /** Always `null` with the Zoom Video SDK, which has no join link. */
  readonly joinUrl: string | null;
  readonly opensAt: string;
  readonly closesAt: string;
}

/** Why the room cannot be joined; each reason has its own message in the session page. */
export type VideoRoomErrorReason =
  /** 503 ROOM_PROVISIONING: the room is still being prepared (retry). */
  | 'PROVISIONING'
  /** 503 VIDEO_PROVIDER_UNAVAILABLE: temporary provider outage (retry). */
  | 'PROVIDER_UNAVAILABLE'
  /** 409 ROOM_NOT_AVAILABLE: outside the access window, in-person, cancelled, completed... */
  | 'NOT_AVAILABLE'
  /** 409 PAYMENT_NOT_HELD: a priced booking whose payment is not held yet. */
  | 'PAYMENT_NOT_HELD'
  /** 403 / 404: the user is not a participant of the booking, or it does not exist. */
  | 'FORBIDDEN';

export class VideoRoomError extends Error {
  constructor(
    readonly reason: VideoRoomErrorReason,
    message = `Video room unavailable: ${reason}`,
  ) {
    super(message);
    this.name = 'VideoRoomError';
    Object.setPrototypeOf(this, VideoRoomError.prototype);
  }
}

export interface VideoRoomPort {
  /** Rejects with `VideoRoomError` (`FORBIDDEN`) when the user is not student/tutor of the booking. */
  getBooking(bookingId: string, signal?: AbortSignal): Promise<BookingResponse>;
  /** Rejects with `VideoRoomError` for the contract's room errors. */
  getVideoRoom(bookingId: string, signal?: AbortSignal): Promise<VideoRoomResponse>;
}
