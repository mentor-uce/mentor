import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PublicSettingsApiAdapter,
  TutorServicesApiAdapter,
} from '@/adapters/tutorServicesApiAdapter';
import { ServiceNotFoundError } from '@/ports';
import type { ServiceFormValues } from '@/ports';

const http = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
}));
vi.mock('@/services/api', () => ({ httpClient: http }));

const DTO = {
  id: 'svc-1',
  tutor: { id: 'tutor-1', fullName: 'Sarith Mijal' },
  title: 'Physics II',
  subject: 'Physics',
  description: 'Mechanics',
  modality: 'VIRTUAL',
  meetingPoint: null,
  currency: 'USD',
  hourlyPriceCents: 0,
  sessionPriceCents: 0,
  durationMinutes: 60,
  nextAvailableSlotAt: null,
  freeSlotCount: 3,
  createdAt: '2026-12-09T10:00:00Z',
  updatedAt: '2026-12-09T10:00:00Z',
};

const VALUES: ServiceFormValues = {
  subject: ' Physics ',
  title: ' Physics II ',
  description: ' Mechanics ',
  modality: 'VIRTUAL',
  meetingPoint: 'ignored for virtual',
  durationMinutes: 60,
  hourlyPriceCents: null,
};

beforeEach(() => vi.clearAllMocks());

describe('TutorServicesApiAdapter', () => {
  it('lists the tutor services from GET /services/mine and maps them', async () => {
    http.get.mockResolvedValue({ data: { content: [DTO], page: 0, size: 100 } });
    const list = await new TutorServicesApiAdapter().listMine();

    expect(http.get).toHaveBeenCalledWith('/services/mine', { params: { page: 0, size: 100 } });
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: 'svc-1', freeSlotCount: 3, tutor: { fullName: 'Sarith Mijal' } });
    expect(list[0]).not.toHaveProperty('active');
  });

  it('treats a missing freeSlotCount as zero and an empty page as no services', async () => {
    http.get.mockResolvedValueOnce({ data: { content: [{ ...DTO, freeSlotCount: undefined }] } });
    expect((await new TutorServicesApiAdapter().listMine())[0].freeSlotCount).toBe(0);
    http.get.mockResolvedValueOnce({ data: { content: [] } });
    expect(await new TutorServicesApiAdapter().listMine()).toEqual([]);
  });

  it('finds one service in the tutor list and rejects with ServiceNotFoundError otherwise', async () => {
    http.get.mockResolvedValue({ data: { content: [DTO] } });
    expect((await new TutorServicesApiAdapter().getMine('svc-1')).title).toBe('Physics II');
    await expect(new TutorServicesApiAdapter().getMine('other')).rejects.toBeInstanceOf(
      ServiceNotFoundError,
    );
  });

  it('creates a free virtual service with price 0 and no meeting point', async () => {
    http.post.mockResolvedValue({ data: DTO });
    await new TutorServicesApiAdapter().create(VALUES);

    expect(http.post).toHaveBeenCalledWith('/services', {
      title: 'Physics II',
      subject: 'Physics',
      description: 'Mechanics',
      modality: 'VIRTUAL',
      meetingPoint: null,
      hourlyPriceCents: 0,
      durationMinutes: 60,
    });
  });

  it('keeps the meeting point of an in-person service when updating', async () => {
    http.put.mockResolvedValue({ data: { ...DTO, modality: 'IN_PERSON', meetingPoint: 'Library' } });
    const updated = await new TutorServicesApiAdapter().update('svc-1', {
      ...VALUES,
      modality: 'IN_PERSON',
      meetingPoint: ' Library ',
      hourlyPriceCents: 450,
    });

    expect(http.put).toHaveBeenCalledWith(
      '/services/svc-1',
      expect.objectContaining({ modality: 'IN_PERSON', meetingPoint: 'Library', hourlyPriceCents: 450 }),
    );
    expect(updated.meetingPoint).toBe('Library');
  });
});

describe('TutorServicesApiAdapter status (MEN-264)', () => {
  it('maps the status of the service and defaults to ACTIVE when absent', async () => {
    http.get.mockResolvedValue({
      data: { content: [{ ...DTO, status: 'PAUSED' }, DTO] },
    });
    const list = await new TutorServicesApiAdapter().listMine();
    expect(list.map((s) => s.status)).toEqual(['PAUSED', 'ACTIVE']);
  });

  it('pauses a service with PATCH /services/{id}/status', async () => {
    http.patch.mockResolvedValue({ data: { ...DTO, status: 'PAUSED' } });
    const updated = await new TutorServicesApiAdapter().setStatus('svc-1', 'PAUSED');

    expect(http.patch).toHaveBeenCalledWith('/services/svc-1/status', { status: 'PAUSED' });
    expect(updated.status).toBe('PAUSED');
  });
});

describe('PublicSettingsApiAdapter', () => {
  it('reads GET /settings/public', async () => {
    http.get.mockResolvedValue({ data: { maxHourlyPriceCents: 0, paidBookingsEnabled: false } });
    expect(await new PublicSettingsApiAdapter().getPublic()).toEqual({
      maxHourlyPriceCents: 0,
      paidBookingsEnabled: false,
    });
    expect(http.get).toHaveBeenCalledWith('/settings/public');
  });
});
