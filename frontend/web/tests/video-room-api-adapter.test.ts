import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VideoRoomApiAdapter } from '@/adapters/videoRoomApiAdapter';
import { VideoRoomError } from '@/ports';
import { ApiGatewayError } from '@/services/api';

const http = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/api')>();
  return { ...actual, httpClient: http };
});

beforeEach(() => vi.clearAllMocks());

function reject(statusCode: number, code?: string) {
  http.get.mockRejectedValue(new ApiGatewayError({ statusCode, code, message: 'x' }));
}

describe('VideoRoomApiAdapter (MEN-227)', () => {
  it('reads the room from GET /bookings/{id}/video-room', async () => {
    http.get.mockResolvedValue({
      data: { bookingId: 'b', provider: 'p', status: 'READY', sessionName: 'booking-b', accessToken: 'jwt', opensAt: 'a', closesAt: 'b' },
    });
    const room = await new VideoRoomApiAdapter().getVideoRoom('b');
    expect(http.get.mock.calls[0][0]).toBe('/bookings/b/video-room');
    expect(room.joinUrl).toBeNull();
    expect(room.sessionName).toBe('booking-b');
  });

  it.each([
    [503, 'ROOM_PROVISIONING', 'PROVISIONING'],
    [503, 'VIDEO_PROVIDER_UNAVAILABLE', 'PROVIDER_UNAVAILABLE'],
    [409, 'ROOM_NOT_AVAILABLE', 'NOT_AVAILABLE'],
    [409, 'PAYMENT_NOT_HELD', 'PAYMENT_NOT_HELD'],
    [403, 'FORBIDDEN', 'FORBIDDEN'],
    [404, 'NOT_FOUND', 'FORBIDDEN'],
  ])('maps %s %s to %s', async (status, code, reason) => {
    reject(status, code);
    await expect(new VideoRoomApiAdapter().getVideoRoom('b')).rejects.toMatchObject({
      constructor: VideoRoomError,
      reason,
    });
  });

  it('treats 403/404 of GET /bookings/{id} as no access', async () => {
    reject(403, 'FORBIDDEN');
    await expect(new VideoRoomApiAdapter().getBooking('b')).rejects.toBeInstanceOf(VideoRoomError);
  });
});
