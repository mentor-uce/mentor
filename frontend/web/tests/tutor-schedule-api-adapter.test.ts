import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TutorScheduleApiAdapter } from '@/adapters/tutorScheduleApiAdapter';
import { SlotOverlapError } from '@/ports';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
vi.mock('@/services/api', () => ({
  httpClient: http,
  normalizeApiError: (error: { statusCode?: number }) => ({ statusCode: error?.statusCode ?? 0 }),
}));

const slot = (id: string, startsAt: string, serviceId: string | null = 'svc-1') => ({
  id,
  serviceId,
  startsAt,
  endsAt: new Date(new Date(startsAt).getTime() + 3_600_000).toISOString(),
  status: 'AVAILABLE' as const,
});

const SERVICES = { data: { content: [{ id: 'svc-1', title: 'Física II' }] } };

function mockGet(slots: unknown[]) {
  http.get.mockImplementation(async (url: string) =>
    url === '/schedules/mine' ? { data: slots } : SERVICES,
  );
}

beforeEach(() => vi.clearAllMocks());

describe('TutorScheduleApiAdapter', () => {
  it('lists only the slots that start in the week, ordered, with their service title', async () => {
    mockGet([
      slot('b', '2026-12-09T15:00:00Z'),
      slot('a', '2026-12-08T09:00:00Z'),
      slot('out', '2026-12-14T09:00:00Z'),
      slot('before', '2026-12-07T09:00:00Z'),
      slot('orphan', '2026-12-10T09:00:00Z', null),
    ]);
    const list = await new TutorScheduleApiAdapter().list(
      new Date('2026-12-08T00:00:00Z'),
      new Date('2026-12-14T00:00:00Z'),
    );

    expect(list.map((s) => s.id)).toEqual(['a', 'b', 'orphan']);
    expect(list[0]).toMatchObject({ serviceId: 'svc-1', serviceTitle: 'Física II', status: 'AVAILABLE' });
    expect(list[2]).toMatchObject({ serviceId: '', serviceTitle: 'Servicio' });
    expect(http.get).toHaveBeenCalledWith('/services/mine', { params: { page: 0, size: 100 } });
  });

  it('creates a slot ending at start plus duration and returns it with the service title', async () => {
    mockGet([]);
    http.post.mockResolvedValue({ data: slot('new', '2026-12-10T15:00:00Z') });
    const created = await new TutorScheduleApiAdapter().add({
      serviceId: 'svc-1',
      startsAt: '2026-12-10T15:00:00.000Z',
      durationMinutes: 90,
    });

    expect(http.post).toHaveBeenCalledWith('/schedules', {
      serviceId: 'svc-1',
      startsAt: '2026-12-10T15:00:00.000Z',
      endsAt: '2026-12-10T16:30:00.000Z',
    });
    expect(created).toMatchObject({ id: 'new', serviceTitle: 'Física II' });
  });

  it('turns a 409 into SlotOverlapError and keeps any other error', async () => {
    const values = { serviceId: 'svc-1', startsAt: '2026-12-10T15:00:00.000Z', durationMinutes: 60 };
    http.post.mockRejectedValueOnce({ statusCode: 409 });
    await expect(new TutorScheduleApiAdapter().add(values)).rejects.toBeInstanceOf(SlotOverlapError);

    const boom = { statusCode: 400 };
    http.post.mockRejectedValueOnce(boom);
    await expect(new TutorScheduleApiAdapter().add(values)).rejects.toBe(boom);
  });

  it('removes a slot with DELETE /schedules/{id}', async () => {
    http.delete.mockResolvedValue({ status: 204 });
    await new TutorScheduleApiAdapter().remove('slot-1');
    expect(http.delete).toHaveBeenCalledWith('/schedules/slot-1');
  });
});
