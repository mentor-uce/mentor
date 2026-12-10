import { randomUUID } from 'node:crypto';
import type { APIResponse } from '@playwright/test';
import { API_URL, WEB_ORIGIN, expect, test } from './helpers';

// MEN-117: catalog flow against the real API. The seeded tutor.local publishes a service and a
// schedule slot; the seeded student.local finds them through the search and detail endpoints.
// Runs serially: each test builds on the data created by the previous one.
test.describe.configure({ mode: 'serial' });

interface ServiceDto {
  id: string;
  title: string;
  subject: string;
  modality: string;
  sessionPriceCents: number;
  nextAvailableSlotAt: string | null;
  freeSlotCount: number;
}

interface ScheduleDto {
  id: string;
  serviceId: string;
  startsAt: string;
  endsAt: string;
  status: string;
}

interface PageDto<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

const runId = randomUUID().slice(0, 8);
// A unique subject keeps the search results of this run apart from any other data.
const subject = `E2E-${runId}`;
const title = `E2E catalog service ${runId}`;

// A random day far enough in the future so a retried run never overlaps a slot left by another one.
const slotDay = new Date();
slotDay.setUTCDate(slotDay.getUTCDate() + 2 + Math.floor(Math.random() * 300));
slotDay.setUTCHours(15, 0, 0, 0);
const slotStart = slotDay.toISOString().replace('.000Z', 'Z');
const slotEnd = new Date(slotDay.getTime() + 60 * 60_000).toISOString().replace('.000Z', 'Z');

let serviceId = '';
let scheduleId = '';

// Spring serializes ProblemDetail extra properties either at the top level or under `properties`,
// depending on the Jackson setup: accept both and print the whole body when the code is missing.
async function problemCode(response: APIResponse): Promise<string> {
  const body = (await response.json()) as { code?: string; properties?: { code?: string } };
  const code = body.code ?? body.properties?.code;
  expect(code, `no error code in ${JSON.stringify(body)}`).toBeTruthy();
  return code as string;
}

const auth = (token: string) => ({ Origin: WEB_ORIGIN, Authorization: `Bearer ${token}` });

test.describe('Catalog: publish, schedule and find a tutoring service', () => {
  test('a tutor publishes a free virtual service', async ({ request, tutorToken }) => {
    const response = await request.post(`${API_URL}/api/v1/services`, {
      headers: auth(tutorToken),
      data: {
        title,
        subject,
        description: 'Service created by the catalog end-to-end test.',
        modality: 'VIRTUAL',
        meetingPoint: null,
        hourlyPriceCents: 0,
        durationMinutes: 60,
      },
    });
    expect(response.status()).toBe(201);
    const service = (await response.json()) as ServiceDto;
    expect(service.title).toBe(title);
    expect(service.sessionPriceCents).toBe(0);
    expect(service.nextAvailableSlotAt).toBeNull();
    expect(service.freeSlotCount).toBe(0);
    serviceId = service.id;
  });

  test('a student cannot publish a service', async ({ request, accessToken }) => {
    const response = await request.post(`${API_URL}/api/v1/services`, {
      headers: auth(accessToken),
      data: {
        title: `Not allowed ${runId}`,
        subject,
        description: 'A student must not be able to publish this one.',
        modality: 'VIRTUAL',
        meetingPoint: null,
        hourlyPriceCents: 0,
        durationMinutes: 60,
      },
    });
    expect(response.status()).toBe(403);
  });

  test('a positive price is rejected while paid bookings are disabled', async ({ request, tutorToken }) => {
    const response = await request.post(`${API_URL}/api/v1/services`, {
      headers: auth(tutorToken),
      data: {
        title: `Paid ${runId}`,
        subject,
        description: 'A paid service must be rejected for now.',
        modality: 'VIRTUAL',
        meetingPoint: null,
        hourlyPriceCents: 500,
        durationMinutes: 60,
      },
    });
    expect(response.status()).toBe(400);
    expect(await problemCode(response)).toBe('PAID_BOOKINGS_DISABLED');
  });

  test('the tutor adds a schedule slot to the service', async ({ request, tutorToken }) => {
    expect(serviceId).toBeTruthy();
    const response = await request.post(`${API_URL}/api/v1/schedules`, {
      headers: auth(tutorToken),
      data: { serviceId, startsAt: slotStart, endsAt: slotEnd },
    });
    expect(response.status()).toBe(201);
    const slot = (await response.json()) as ScheduleDto;
    expect(slot.serviceId).toBe(serviceId);
    expect(slot.status).toBe('AVAILABLE');
    expect(new Date(slot.startsAt).getTime()).toBe(new Date(slotStart).getTime());
    scheduleId = slot.id;
  });

  test('an overlapping slot is rejected with 409 SCHEDULE_OVERLAP', async ({ request, tutorToken }) => {
    const start = new Date(new Date(slotStart).getTime() + 30 * 60_000).toISOString();
    const end = new Date(new Date(slotEnd).getTime() + 30 * 60_000).toISOString();
    const response = await request.post(`${API_URL}/api/v1/schedules`, {
      headers: auth(tutorToken),
      data: { serviceId, startsAt: start, endsAt: end },
    });
    expect(response.status()).toBe(409);
    expect(await problemCode(response)).toBe('SCHEDULE_OVERLAP');
  });

  test('a student finds the service by subject and modality, with its availability', async ({
    request,
    accessToken,
  }) => {
    const response = await request.get(`${API_URL}/api/v1/services`, {
      headers: auth(accessToken),
      params: { subject, modality: 'VIRTUAL' },
    });
    expect(response.status()).toBe(200);
    const page = (await response.json()) as PageDto<ServiceDto>;
    // Paginated format and the default page size of 20.
    expect(page).toMatchObject({ page: 0, size: 20, totalElements: 1, totalPages: 1 });
    expect(page.content).toHaveLength(1);
    const [found] = page.content;
    expect(found.id).toBe(serviceId);
    expect(found.freeSlotCount).toBe(1);
    expect(new Date(found.nextAvailableSlotAt as string).getTime()).toBe(new Date(slotStart).getTime());
  });

  test('the search does not return the service for another modality', async ({ request, accessToken }) => {
    const response = await request.get(`${API_URL}/api/v1/services`, {
      headers: auth(accessToken),
      params: { subject, modality: 'IN_PERSON' },
    });
    expect(response.status()).toBe(200);
    const page = (await response.json()) as PageDto<ServiceDto>;
    expect(page.content).toHaveLength(0);
    expect(page.totalElements).toBe(0);
  });

  test('invalid paging and an unknown modality return 400', async ({ request, accessToken }) => {
    const tooBig = await request.get(`${API_URL}/api/v1/services`, { headers: auth(accessToken), params: { size: 101 } });
    expect(tooBig.status()).toBe(400);
    expect(await problemCode(tooBig)).toBe('VALIDATION_ERROR');

    const badModality = await request.get(`${API_URL}/api/v1/services`, {
      headers: auth(accessToken),
      params: { modality: 'NOWHERE' },
    });
    expect(badModality.status()).toBe(400);
  });

  test('the detail endpoint shows the service and its slot', async ({ request, accessToken }) => {
    const detail = await request.get(`${API_URL}/api/v1/services/${serviceId}`, { headers: auth(accessToken) });
    expect(detail.status()).toBe(200);
    const service = (await detail.json()) as ServiceDto;
    expect(service.id).toBe(serviceId);
    expect(service.freeSlotCount).toBe(1);

    const schedules = await request.get(`${API_URL}/api/v1/services/${serviceId}/schedules`, {
      headers: auth(accessToken),
    });
    expect(schedules.status()).toBe(200);
    const page = (await schedules.json()) as PageDto<ScheduleDto>;
    expect(page.content.map((slot) => slot.id)).toEqual([scheduleId]);
  });

  test('an unknown service answers 404', async ({ request, accessToken }) => {
    const response = await request.get(`${API_URL}/api/v1/services/${randomUUID()}`, { headers: auth(accessToken) });
    expect(response.status()).toBe(404);
  });

  test('the catalog needs a token', async ({ request }) => {
    const response = await request.get(`${API_URL}/api/v1/services`, { headers: { Origin: WEB_ORIGIN } });
    expect(response.status()).toBe(401);
  });

  test('deleting the slot clears the availability of the service', async ({ request, tutorToken, accessToken }) => {
    const removed = await request.delete(`${API_URL}/api/v1/schedules/${scheduleId}`, { headers: auth(tutorToken) });
    expect(removed.status()).toBe(204);

    const detail = await request.get(`${API_URL}/api/v1/services/${serviceId}`, { headers: auth(accessToken) });
    const service = (await detail.json()) as ServiceDto;
    expect(service.freeSlotCount).toBe(0);
    expect(service.nextAvailableSlotAt).toBeNull();
  });
});
