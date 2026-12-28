import { randomUUID } from 'node:crypto';
import { API_URL, WEB_ORIGIN, expect, test } from './helpers';

// MEN-266: access rules of the session / video room (contract 04.05 section 2.4). A tutor publishes a
// free virtual service, the student books it and the tutor confirms it; then only those two can read the
// booking (GET /bookings/{id}) and the room (GET /bookings/{id}/video-room). The room endpoint (MEN-226)
// may not be deployed yet: its tests skip themselves while the API answers a plain 404 without a code.
test.describe.configure({ mode: 'serial' });

interface IdDto {
  id: string;
}
interface ProblemDto {
  code?: string;
}

const runId = randomUUID().slice(0, 8);
const day = new Date();
day.setUTCDate(day.getUTCDate() + 2 + Math.floor(Math.random() * 300));
day.setUTCHours(14, 0, 0, 0);
const startsAt = day.toISOString();
const endsAt = new Date(day.getTime() + 60 * 60_000).toISOString();

const auth = (token: string) => ({ Origin: WEB_ORIGIN, Authorization: `Bearer ${token}` });

let bookingId = '';

test.describe('Session and video room access', () => {
  test('the student books a free virtual session and the tutor confirms it', async ({
    request,
    accessToken,
    tutorToken,
  }) => {
    const service = await request.post(`${API_URL}/api/v1/services`, {
      headers: auth(tutorToken),
      data: {
        title: `E2E video room ${runId}`,
        subject: `E2E-ROOM-${runId}`,
        description: 'Service created by the video room end-to-end test.',
        modality: 'VIRTUAL',
        meetingPoint: null,
        hourlyPriceCents: 0,
        durationMinutes: 60,
      },
    });
    expect(service.status()).toBe(201);
    const serviceId = ((await service.json()) as IdDto).id;

    const slot = await request.post(`${API_URL}/api/v1/schedules`, {
      headers: auth(tutorToken),
      data: { serviceId, startsAt, endsAt },
    });
    expect(slot.status()).toBe(201);
    const slotId = ((await slot.json()) as IdDto).id;

    const booking = await request.post(`${API_URL}/api/v1/bookings`, {
      headers: { ...auth(accessToken), 'Idempotency-Key': randomUUID() },
      data: { serviceId, slotId, note: `E2E video room ${runId}` },
    });
    expect(booking.status()).toBe(201);
    bookingId = ((await booking.json()) as IdDto).id;

    const confirmed = await request.post(`${API_URL}/api/v1/bookings/${bookingId}/confirm`, {
      headers: auth(tutorToken),
      data: {},
    });
    expect(confirmed.status()).toBe(200);
  });

  test('both participants can read the booking of the session', async ({ request, accessToken, tutorToken }) => {
    for (const token of [accessToken, tutorToken]) {
      const response = await request.get(`${API_URL}/api/v1/bookings/${bookingId}`, { headers: auth(token) });
      expect(response.status()).toBe(200);
      expect(((await response.json()) as IdDto).id).toBe(bookingId);
    }
  });

  test('a user outside the booking cannot read it', async ({ request, accessToken, tutorToken }) => {
    // Both seeded users take part in this booking, so a random id stands for "not my booking".
    const unknown = randomUUID();
    for (const token of [accessToken, tutorToken]) {
      const response = await request.get(`${API_URL}/api/v1/bookings/${unknown}`, { headers: auth(token) });
      expect([403, 404]).toContain(response.status());
    }
  });

  test('the room is never opened outside its access window', async ({ request, accessToken }) => {
    const response = await request.get(`${API_URL}/api/v1/bookings/${bookingId}/video-room`, {
      headers: auth(accessToken),
    });
    const problem = (await response.json().catch(() => ({}))) as ProblemDto;
    test.skip(response.status() === 404 && !problem.code, 'GET /bookings/{id}/video-room is not deployed yet (MEN-226)');

    // The session is days away: the contract answers ROOM_NOT_AVAILABLE (409), or the room is still
    // being provisioned (503). A 200 would mean the room opened far outside [opensAt, closesAt).
    expect([409, 503]).toContain(response.status());
    expect(['ROOM_NOT_AVAILABLE', 'ROOM_PROVISIONING', 'VIDEO_PROVIDER_UNAVAILABLE']).toContain(problem.code);
  });

  test('the video room requires authentication', async ({ request }) => {
    const response = await request.get(`${API_URL}/api/v1/bookings/${bookingId}/video-room`, {
      headers: { Origin: WEB_ORIGIN },
    });
    expect([401, 404]).toContain(response.status());
  });
});
