import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ServiceDetailApiAdapter, ServicesApiAdapter } from '@/adapters/servicesApiAdapter';
import { ServiceNotFoundError } from '@/ports';

const http = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/services/api', () => ({
  httpClient: http,
  normalizeApiError: (error: { statusCode?: number }) => ({ statusCode: error?.statusCode ?? 0 }),
}));

const DTO = {
  id: 'svc-1',
  tutor: { id: 'tutor-1', fullName: 'Sarith Mijal' },
  title: 'Cálculo I',
  subject: 'Cálculo',
  description: 'Derivadas',
  modality: 'VIRTUAL',
  meetingPoint: null,
  currency: 'USD',
  hourlyPriceCents: 0,
  sessionPriceCents: 0,
  durationMinutes: 60,
  nextAvailableSlotAt: '2026-12-10T15:00:00Z',
  freeSlotCount: 2,
  createdAt: '2026-12-09T10:00:00Z',
  updatedAt: '2026-12-09T10:00:00Z',
};

beforeEach(() => vi.clearAllMocks());

describe('ServicesApiAdapter', () => {
  it('searches GET /services sending only the filters that were set', async () => {
    http.get.mockResolvedValue({
      data: { content: [DTO], page: 1, size: 6, totalElements: 7, totalPages: 2 },
    });
    const controller = new AbortController();
    const page = await new ServicesApiAdapter().search(
      { subject: ' cálculo ', modality: 'VIRTUAL', sort: 'title,asc', page: 1, size: 6 },
      controller.signal,
    );

    expect(http.get).toHaveBeenCalledWith('/services', {
      params: { page: 1, size: 6, subject: 'cálculo', modality: 'VIRTUAL', sort: 'title,asc' },
      signal: controller.signal,
    });
    expect(page).toMatchObject({ page: 1, size: 6, totalElements: 7, totalPages: 2 });
    expect(page.content[0]).toMatchObject({ id: 'svc-1', tutor: { fullName: 'Sarith Mijal' } });
    expect(page.content[0]).not.toHaveProperty('updatedAt');
  });

  it('uses page 0 and size 20 and omits empty filters by default', async () => {
    http.get.mockResolvedValue({ data: { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 } });
    const page = await new ServicesApiAdapter().search({ subject: '  ' });

    expect(http.get).toHaveBeenCalledWith('/services', {
      params: { page: 0, size: 20 },
      signal: undefined,
    });
    expect(page.content).toEqual([]);
  });
});

describe('ServiceDetailApiAdapter', () => {
  it('reads one service from GET /services/{id}', async () => {
    http.get.mockResolvedValue({ data: DTO });
    const service = await new ServiceDetailApiAdapter().getById('svc-1');

    expect(http.get).toHaveBeenCalledWith('/services/svc-1', { signal: undefined });
    expect(service.title).toBe('Cálculo I');
  });

  it('turns a 404 into ServiceNotFoundError and keeps any other error', async () => {
    http.get.mockRejectedValueOnce({ statusCode: 404 });
    await expect(new ServiceDetailApiAdapter().getById('nope')).rejects.toBeInstanceOf(
      ServiceNotFoundError,
    );
    const boom = { statusCode: 503 };
    http.get.mockRejectedValueOnce(boom);
    await expect(new ServiceDetailApiAdapter().getById('svc-1')).rejects.toBe(boom);
  });

  it('lists the future slots from GET /services/{id}/schedules', async () => {
    http.get.mockResolvedValue({
      data: {
        content: [
          {
            id: 'slot-1',
            tutorKeycloakId: 'tutor-1',
            serviceId: 'svc-1',
            startsAt: '2026-12-10T15:00:00Z',
            endsAt: '2026-12-10T16:00:00Z',
            status: 'AVAILABLE',
            createdAt: '2026-12-09T10:00:00Z',
            updatedAt: '2026-12-09T10:00:00Z',
          },
        ],
        page: 0,
        size: 100,
        totalElements: 1,
        totalPages: 1,
      },
    });
    const page = await new ServiceDetailApiAdapter().listSchedules('svc-1');

    expect(http.get).toHaveBeenCalledWith('/services/svc-1/schedules', {
      params: { page: 0, size: 100 },
      signal: undefined,
    });
    expect(page.content).toEqual([
      {
        id: 'slot-1',
        serviceId: 'svc-1',
        startsAt: '2026-12-10T15:00:00Z',
        endsAt: '2026-12-10T16:00:00Z',
        status: 'AVAILABLE',
      },
    ]);
  });
});
