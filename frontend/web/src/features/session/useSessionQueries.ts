import { useQuery } from '@tanstack/react-query';
import { videoRoomApiAdapter } from '@/adapters';
import { queryKeys } from '@/app/queryKeys';
import { VideoRoomError } from '@/ports';
import type { BookingResponse, VideoRoomPort, VideoRoomResponse } from '@/ports';

/** The booking of the session; a 403/404 is final, so it is not retried. */
export function useSessionBookingQuery(
  bookingId: string | undefined,
  port: VideoRoomPort = videoRoomApiAdapter,
) {
  return useQuery<BookingResponse, Error>({
    queryKey: queryKeys.session.booking(bookingId ?? ''),
    queryFn: ({ signal }) => port.getBooking(bookingId as string, signal),
    enabled: Boolean(bookingId),
    retry: (count, error) => !(error instanceof VideoRoomError) && count < 1,
  });
}

/**
 * Joins the room: only runs once `enabled` is true (the user pressed "Unirme").
 * Credentials are short-lived, so they are never cached or retried automatically;
 * the user retries explicitly (`ROOM_PROVISIONING`, `VIDEO_PROVIDER_UNAVAILABLE`).
 */
export function useVideoRoomQuery(
  bookingId: string | undefined,
  enabled: boolean,
  port: VideoRoomPort = videoRoomApiAdapter,
) {
  return useQuery<VideoRoomResponse, Error>({
    queryKey: queryKeys.session.room(bookingId ?? ''),
    queryFn: ({ signal }) => port.getVideoRoom(bookingId as string, signal),
    enabled: Boolean(bookingId) && enabled,
    retry: false,
    gcTime: 0,
    staleTime: 0,
  });
}
