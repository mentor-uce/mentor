import { VideoRoomError } from '@/ports';
import type { BookingResponse, VideoRoomPort, VideoRoomResponse } from '@/ports';
import { httpClient, normalizeApiError } from '@/services/api';
import { mapBooking } from './bookingsApiAdapter';

/**
 * `VideoRoomPort` over `GET /bookings/{id}` and `GET /bookings/{id}/video-room` (MEN-227).
 * Maps the contract's room errors (04.05 section 2.4) to `VideoRoomError` reasons.
 */
export class VideoRoomApiAdapter implements VideoRoomPort {
  async getBooking(bookingId: string, signal?: AbortSignal): Promise<BookingResponse> {
    try {
      const response = await httpClient.get(`/bookings/${encodeURIComponent(bookingId)}`, {
        signal,
      });
      return mapBooking(response.data);
    } catch (error) {
      const normalized = normalizeApiError(error);
      if (normalized.statusCode === 403 || normalized.statusCode === 404) {
        throw new VideoRoomError('FORBIDDEN', normalized.message);
      }
      throw normalized;
    }
  }

  async getVideoRoom(bookingId: string, signal?: AbortSignal): Promise<VideoRoomResponse> {
    try {
      const response = await httpClient.get<VideoRoomResponse>(
        `/bookings/${encodeURIComponent(bookingId)}/video-room`,
        { signal },
      );
      return { ...response.data, accessToken: response.data.accessToken ?? null };
    } catch (error) {
      const normalized = normalizeApiError(error);
      if (normalized.statusCode === 403 || normalized.statusCode === 404) {
        throw new VideoRoomError('FORBIDDEN', normalized.message);
      }
      if (normalized.statusCode === 409) {
        throw new VideoRoomError(
          normalized.code === 'PAYMENT_NOT_HELD' ? 'PAYMENT_NOT_HELD' : 'NOT_AVAILABLE',
          normalized.message,
        );
      }
      if (normalized.statusCode === 503) {
        throw new VideoRoomError(
          normalized.code === 'ROOM_PROVISIONING' ? 'PROVISIONING' : 'PROVIDER_UNAVAILABLE',
          normalized.message,
        );
      }
      throw normalized;
    }
  }
}

export const videoRoomApiAdapter: VideoRoomPort = new VideoRoomApiAdapter();
