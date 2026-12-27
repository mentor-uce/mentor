import { randomUUID } from 'node:crypto';
import { API_URL, WEB_ORIGIN, expect, test } from './helpers';

// MEN-195: bookings flow against the real API (F4, contract 04.05). The seeded tutor.local publishes a
// free service with two slots; the seeded student.local requests, lists and cancels bookings, and the
// tutor confirms or rejects them. Runs serially: each test builds on the data created by the previous one.
test.describe.configure({ mode: 'serial' });

interface ServiceDto {
  id: string;
}

interface ScheduleDto {
  id: string;
}

interface BookingDto {
  id: string;
  serviceId: string;
  slotId: string;
  studentKeycloakId: string;
  tutorKeycloakId: string;
  startsAt: string;
  endsAt: string;
  status: string;
  note: string | null;
  agreedPriceCents: number;
  paymentRequired: boolean;
  allowedActions: string[];
  reasonCode: string | null;
  cancellationActor: string | null;
}

interface PageDto<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

interface ProblemDto {
  code?: string;
}

const runId = randomUUID().slice(0, 8);

// Two one-hour slots on a random day far in the future, so a retried run never overlaps another one.
const day = new Date();
day.setUTCDate(day.getUTCDate() + 2 + Math.floor(Math.random() * 300));
day.setUTCHours(14, 0, 0, 0);
const slotAt = (offsetHours: number) => {
  const start = new Date(day.getTime() + offsetHours * 60 * 60_000);
  const end = new Date(start.getTime() + 60 * 60_000);
  return { startsAt: start.toISOString(), endsAt: end.toISOString() };
};

let serviceId = '';
let firstSlotId = '';
let secondSlotId = '';
let bookingId = '';
let rejectedBookingId = '';
const idempotencyKey = randomUUID();
const note = `E2E booking ${runId}`;

const auth = (token: string) => ({ Origin: WEB_ORIGIN, Authorization: `Bearer ${token}` });
const bookingHeaders = (token: string, key: string = randomUUID()) => ({ ...auth(token), 'Idempotency-Key': key });

test.describe('Bookings: request, confirm, reject and cancel a free session', () => {
  test('the tutor publishes a free service with two slots', async ({ request, tutorToken }) => {
    const service = await request.post(`${API_URL}/api/v1/services`, {
      headers: auth(tutorToken),
      data: {
        title: `E2E bookings service ${runId}`,
        subject: `E2E-BOOK-${runId}`,
        description: 'Service created by the bookings end-to-end test.',
        modality: 'VIRTUAL',
        meetingPoint: null,
        hourlyPriceCents: 0,
        durationMinutes: 60,
      },
    });
    expect(service.status()).toBe(201);
    serviceId = ((await service.json()) as ServiceDto).id;

    const first = await request.post(`${API_URL}/api/v1/schedules`, {
      headers: auth(tutorToken),
      data: { serviceId, ...slotAt(0) },
    });
    expect(first.status()).toBe(201);
    firstSlotId = ((await first.json()) as ScheduleDto).id;

    const second = await request.post(`${API_URL}/api/v1/schedules`, {
      headers: auth(tutorToken),
      data: { serviceId, ...slotAt(2) },
    });
    expect(second.status()).toBe(201);
    secondSlotId = ((await second.json()) as ScheduleDto).id;
  });

  test('a booking request without Idempotency-Key is rejected with 400', async ({ request, accessToken }) => {
    const response = await request.post(`${API_URL}/api/v1/bookings`, {
      headers: auth(accessToken),
      data: { serviceId, slotId: firstSlotId, note },
    });
    expect(response.status()).toBe(400);
    expect(((await response.json()) as ProblemDto).code).toBe('IDEMPOTENCY_KEY_REQUIRED');
  });

  test('the student requests the first slot and gets a PENDING free booking', async ({ request, accessToken }) => {
    const response = await request.post(`${API_URL}/api/v1/bookings`, {
      headers: bookingHeaders(accessToken, idempotencyKey),
      data: { serviceId, slotId: firstSlotId, note },
    });
    expect(response.status()).toBe(201);
    const booking = (await response.json()) as BookingDto;
    expect(booking).toMatchObject({
      serviceId,
      slotId: firstSlotId,
      status: 'PENDING',
      note,
      agreedPriceCents: 0,
      paymentRequired: false,
      allowedActions: ['CANCEL'],
    });
    expect(new Date(booking.startsAt).getTime()).toBe(new Date(slotAt(0).startsAt).getTime());
    bookingId = booking.id;
  });

  test('repeating the same Idempotency-Key and payload returns the same booking', async ({ request, accessToken }) => {
    const response = await request.post(`${API_URL}/api/v1/bookings`, {
      headers: bookingHeaders(accessToken, idempotencyKey),
      data: { serviceId, slotId: firstSlotId, note },
    });
    expect(response.status()).toBe(201);
    expect(((await response.json()) as BookingDto).id).toBe(bookingId);
  });

  test('reusing the Idempotency-Key with another payload answers 409', async ({ request, accessToken }) => {
    const response = await request.post(`${API_URL}/api/v1/bookings`, {
      headers: bookingHeaders(accessToken, idempotencyKey),
      data: { serviceId, slotId: firstSlotId, note: `${note} changed` },
    });
    expect(response.status()).toBe(409);
    expect(((await response.json()) as ProblemDto).code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  test('a second request for the same slot with a new key is a duplicate', async ({ request, accessToken }) => {
    const response = await request.post(`${API_URL}/api/v1/bookings`, {
      headers: bookingHeaders(accessToken),
      data: { serviceId, slotId: firstSlotId, note },
    });
    expect(response.status()).toBe(409);
    expect(((await response.json()) as ProblemDto).code).toBe('DUPLICATE_BOOKING');
  });

  test('the tutor cannot book their own service', async ({ request, tutorToken }) => {
    const response = await request.post(`${API_URL}/api/v1/bookings`, {
      headers: bookingHeaders(tutorToken),
      data: { serviceId, slotId: secondSlotId, note },
    });
    expect(response.status()).toBe(403);
    expect(((await response.json()) as ProblemDto).code).toBe('CANNOT_BOOK_OWN_SERVICE');
  });

  test('the student cannot confirm their own request', async ({ request, accessToken }) => {
    const response = await request.post(`${API_URL}/api/v1/bookings/${bookingId}/confirm`, {
      headers: auth(accessToken),
    });
    expect(response.status()).toBe(403);
  });

  test('the tutor sees the request and confirms it', async ({ request, tutorToken }) => {
    const pending = await request.get(`${API_URL}/api/v1/bookings/mine`, {
      headers: auth(tutorToken),
      params: { role: 'TUTOR', status: 'PENDING', size: 100 },
    });
    expect(pending.status()).toBe(200);
    const page = (await pending.json()) as PageDto<BookingDto>;
    expect(page.content.map((booking) => booking.id)).toContain(bookingId);

    const response = await request.post(`${API_URL}/api/v1/bookings/${bookingId}/confirm`, {
      headers: auth(tutorToken),
    });
    expect(response.status()).toBe(200);
    const booking = (await response.json()) as BookingDto;
    expect(booking.status).toBe('CONFIRMED');
    expect(booking.allowedActions).toEqual(['CANCEL']);
  });

  test('confirming the same booking again is an invalid transition', async ({ request, tutorToken }) => {
    const response = await request.post(`${API_URL}/api/v1/bookings/${bookingId}/confirm`, {
      headers: auth(tutorToken),
    });
    expect(response.status()).toBe(409);
    expect(((await response.json()) as ProblemDto).code).toBe('INVALID_BOOKING_TRANSITION');
  });

  test('the student lists the confirmed booking in My bookings', async ({ request, accessToken }) => {
    const response = await request.get(`${API_URL}/api/v1/bookings/mine`, {
      headers: auth(accessToken),
      params: { status: 'CONFIRMED', size: 100 },
    });
    expect(response.status()).toBe(200);
    const page = (await response.json()) as PageDto<BookingDto>;
    const mine = page.content.find((booking) => booking.id === bookingId);
    expect(mine?.status).toBe('CONFIRMED');
  });

  test('the tutor rejects a request for the second slot with a reason', async ({
    request,
    accessToken,
    tutorToken,
  }) => {
    const created = await request.post(`${API_URL}/api/v1/bookings`, {
      headers: bookingHeaders(accessToken),
      data: { serviceId, slotId: secondSlotId, note },
    });
    expect(created.status()).toBe(201);
    rejectedBookingId = ((await created.json()) as BookingDto).id;

    const response = await request.post(`${API_URL}/api/v1/bookings/${rejectedBookingId}/reject`, {
      headers: auth(tutorToken),
      data: { reason: 'I am not available at that time' },
    });
    expect(response.status()).toBe(200);
    const booking = (await response.json()) as BookingDto;
    expect(booking.status).toBe('REJECTED');
    expect(booking.allowedActions).toEqual([]);
  });

  test('the student cancels the confirmed booking, and only once', async ({ request, accessToken }) => {
    const response = await request.post(`${API_URL}/api/v1/bookings/${bookingId}/cancel`, {
      headers: auth(accessToken),
      data: { reason: 'I can no longer attend' },
    });
    expect(response.status()).toBe(200);
    const booking = (await response.json()) as BookingDto;
    expect(booking.status).toBe('CANCELLED');
    expect(booking.cancellationActor).toBe('STUDENT');
    expect(booking.allowedActions).toEqual([]);

    const again = await request.post(`${API_URL}/api/v1/bookings/${bookingId}/cancel`, {
      headers: auth(accessToken),
    });
    expect(again.status()).toBe(409);
    expect(((await again.json()) as ProblemDto).code).toBe('INVALID_BOOKING_TRANSITION');
  });

  test('an unknown booking answers 404', async ({ request, tutorToken }) => {
    const response = await request.post(`${API_URL}/api/v1/bookings/${randomUUID()}/confirm`, {
      headers: auth(tutorToken),
    });
    expect(response.status()).toBe(404);
  });

  test('the bookings endpoints need a token', async ({ request }) => {
    const create = await request.post(`${API_URL}/api/v1/bookings`, {
      headers: { Origin: WEB_ORIGIN, 'Idempotency-Key': randomUUID() },
      data: { serviceId, slotId: secondSlotId },
    });
    expect(create.status()).toBe(401);

    const mine = await request.get(`${API_URL}/api/v1/bookings/mine`, { headers: { Origin: WEB_ORIGIN } });
    expect(mine.status()).toBe(401);
  });
});
