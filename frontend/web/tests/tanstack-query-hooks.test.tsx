// @vitest-environment jsdom
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useCatalogCategoriesQuery,
  useCatalogSubjectsQuery,
} from '@/features/catalog/hooks/useCatalogQueries';
import {
  useServiceDetailQuery,
  useServiceSchedulesQuery,
} from '@/features/catalog/hooks/useServiceDetailQuery';
import { useServiceSearchQuery } from '@/features/catalog/hooks/useServiceSearchQuery';
import { useGatewayHelloQuery } from '@/features/gateway/hooks/useGatewayQueries';
import { useCurrentUserQuery } from '@/features/identity/hooks/useIdentityQueries';
import * as identityApi from '@/features/identity/services/identityApi';
import { useWeekSlotsQuery } from '@/features/tutor-schedule/hooks/useTutorSchedule';
import {
  useMyServiceQuery,
  useMyServicesQuery,
  usePublicSettingsQuery,
} from '@/features/tutor-services/hooks/useTutorServices';
import { ServiceNotFoundError } from '@/ports';
import type {
  CatalogPort,
  GatewayPort,
  PublicSettingsPort,
  ServiceDetailPort,
  ServicesPort,
  TutorSchedulePort,
  TutorServicesPort,
} from '@/ports';
import { ApiGatewayError } from '@/services/api';

function createTestWrapper() {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        retryDelay: 0,
      },
    },
  });

  const Wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );

  return { client, Wrapper };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.restoreAllMocks();
});

afterEach(() => {
  cleanup();
});

describe('TanStack Query hooks — loading, error, and refetch states (MEN-176)', () => {
  describe('Catalog hooks (useCatalogSubjectsQuery & useCatalogCategoriesQuery)', () => {
    it('covers loading, error, and refetch recovery for subjects', async () => {
      const firstLoad = deferred<{ id: string; name: string }[]>();
      const gatewayError = new ApiGatewayError({ statusCode: 503, message: 'Service unavailable' });
      const port: CatalogPort = {
        listSubjects: vi
          .fn()
          .mockReturnValueOnce(firstLoad.promise)
          .mockRejectedValueOnce(gatewayError)
          .mockResolvedValueOnce([{ id: 'sub-1', name: 'Calculus I' }]),
        listCategories: vi.fn().mockResolvedValue([]),
      };

      const { Wrapper } = createTestWrapper();
      const { result } = renderHook(() => useCatalogSubjectsQuery(true, port), {
        wrapper: Wrapper,
      });

      expect(result.current.isLoading).toBe(true);
      expect(result.current.data).toBeUndefined();

      await act(async () => {
        firstLoad.reject(gatewayError);
      });

      await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 3000 });
      expect(result.current.error?.statusCode).toBe(503);

      await act(async () => {
        await result.current.refetch();
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual([{ id: 'sub-1', name: 'Calculus I' }]);
      expect(port.listSubjects).toHaveBeenCalledTimes(3);
    });

    it('covers loading, error, and refetch recovery for categories', async () => {
      const firstLoad = deferred<{ id: string; name: string }[]>();
      const gatewayError = new ApiGatewayError({ statusCode: 500, message: 'Server error' });
      const port: CatalogPort = {
        listSubjects: vi.fn().mockResolvedValue([]),
        listCategories: vi
          .fn()
          .mockReturnValueOnce(firstLoad.promise)
          .mockRejectedValueOnce(gatewayError)
          .mockResolvedValueOnce([{ id: 'cat-1', name: 'Mathematics' }]),
      };

      const { Wrapper } = createTestWrapper();
      const { result } = renderHook(() => useCatalogCategoriesQuery(true, port), {
        wrapper: Wrapper,
      });

      expect(result.current.isLoading).toBe(true);

      await act(async () => {
        firstLoad.reject(gatewayError);
      });

      await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 3000 });

      await act(async () => {
        await result.current.refetch();
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual([{ id: 'cat-1', name: 'Mathematics' }]);
    });
  });

  describe('Services search & detail hooks', () => {
    it('covers loading, error, and refetch for useServiceSearchQuery and forwards default filters', async () => {
      const firstLoad = deferred<{
        content: { id: string; title: string }[];
        page: number;
        size: number;
        totalElements: number;
        totalPages: number;
      }>();

      const port: ServicesPort = {
        search: vi
          .fn()
          .mockReturnValueOnce(firstLoad.promise)
          .mockResolvedValueOnce({
            content: [{ id: 'svc-1', title: 'Linear Algebra' }],
            page: 0,
            size: 20,
            totalElements: 1,
            totalPages: 1,
          }),
      };

      const { Wrapper } = createTestWrapper();
      const { result } = renderHook(() => useServiceSearchQuery({ page: 0, size: 20 }, port), {
        wrapper: Wrapper,
      });

      expect(result.current.isLoading).toBe(true);

      await act(async () => {
        firstLoad.reject(new Error('Gateway timeout'));
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.error?.message).toBe('Gateway timeout');

      await act(async () => {
        await result.current.refetch();
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data?.size).toBe(20);
      expect(result.current.data?.content).toHaveLength(1);
      expect(port.search).toHaveBeenCalledWith(
        { page: 0, size: 20 },
        expect.any(AbortSignal),
      );
    });

    it('covers loading, 404 non-retry error, and refetch for useServiceDetailQuery', async () => {
      const firstLoad = deferred<never>();
      const port: ServiceDetailPort = {
        getById: vi
          .fn()
          .mockReturnValueOnce(firstLoad.promise)
          .mockResolvedValueOnce({
            id: 'svc-1',
            tutor: { id: 'tutor-1', fullName: 'Ana Morales' },
            title: 'Physics I',
            subject: 'Physics',
            description: 'Kinematics',
            modality: 'VIRTUAL',
            meetingPoint: null,
            currency: 'USD',
            hourlyPriceCents: 0,
            sessionPriceCents: 0,
            durationMinutes: 60,
            nextAvailableSlotAt: null,
            freeSlotCount: 1,
            createdAt: '2026-12-10T10:00:00Z',
          }),
        listSchedules: vi.fn(),
      };

      const { Wrapper } = createTestWrapper();
      const { result } = renderHook(() => useServiceDetailQuery('svc-1', port), {
        wrapper: Wrapper,
      });

      expect(result.current.isLoading).toBe(true);

      await act(async () => {
        firstLoad.reject(new ServiceNotFoundError('svc-1'));
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.error).toBeInstanceOf(ServiceNotFoundError);
      expect(port.getById).toHaveBeenCalledTimes(1);

      await act(async () => {
        await result.current.refetch();
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data?.title).toBe('Physics I');
    });

    it('covers loading, error, and refetch for useServiceSchedulesQuery', async () => {
      const firstLoad = deferred<never>();
      const port: ServiceDetailPort = {
        getById: vi.fn(),
        listSchedules: vi
          .fn()
          .mockReturnValueOnce(firstLoad.promise)
          .mockResolvedValueOnce({
            content: [
              {
                id: 'slot-1',
                serviceId: 'svc-1',
                startsAt: '2026-12-14T15:00:00Z',
                endsAt: '2026-12-14T16:00:00Z',
                status: 'AVAILABLE',
              },
            ],
            page: 0,
            size: 100,
            totalElements: 1,
            totalPages: 1,
          }),
      };

      const { Wrapper } = createTestWrapper();
      const { result } = renderHook(() => useServiceSchedulesQuery('svc-1', port), {
        wrapper: Wrapper,
      });

      expect(result.current.isLoading).toBe(true);

      await act(async () => {
        firstLoad.reject(new Error('Failed to load slots'));
      });

      await waitFor(() => expect(result.current.isError).toBe(true));

      await act(async () => {
        await result.current.refetch();
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data?.content[0].id).toBe('slot-1');
    });
  });

  describe('Gateway & Identity hooks', () => {
    it('covers loading, error, and refetch for useGatewayHelloQuery', async () => {
      const firstLoad = deferred<never>();
      const gatewayError = new ApiGatewayError({ statusCode: 503, message: 'Gateway down' });
      const port: GatewayPort = {
        checkHello: vi
          .fn()
          .mockReturnValueOnce(firstLoad.promise)
          .mockRejectedValueOnce(gatewayError)
          .mockResolvedValueOnce({
            message: 'Hello from Mentor API Gateway',
            checkedAt: '2026-12-12T00:00:00Z',
          }),
      };

      const { Wrapper } = createTestWrapper();
      const { result } = renderHook(() => useGatewayHelloQuery(true, port), {
        wrapper: Wrapper,
      });

      expect(result.current.isLoading).toBe(true);

      await act(async () => {
        firstLoad.reject(gatewayError);
      });

      await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 3000 });

      await act(async () => {
        await result.current.refetch();
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data?.message).toBe('Hello from Mentor API Gateway');
    });

    it('covers loading, error, and refetch for useCurrentUserQuery', async () => {
      const firstLoad = deferred<never>();
      const profileSpy = vi
        .spyOn(identityApi, 'getCurrentUserProfile')
        .mockReturnValueOnce(firstLoad.promise)
        .mockResolvedValueOnce({
          id: 'user-1',
          email: 'student@uce.edu.ec',
          fullName: 'Kevin Tenorio',
          career: 'Ingeniería en Sistemas',
          emailVerified: true,
          roles: ['STUDENT'],
          activeRole: 'STUDENT',
        });

      const { Wrapper } = createTestWrapper();
      const { result } = renderHook(() => useCurrentUserQuery(true), {
        wrapper: Wrapper,
      });

      expect(result.current.isLoading).toBe(true);

      await act(async () => {
        firstLoad.reject(new ApiGatewayError({ statusCode: 401, message: 'Session expired' }));
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.error?.statusCode).toBe(401);

      await act(async () => {
        await result.current.refetch();
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data?.fullName).toBe('Kevin Tenorio');
      expect(profileSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('Tutor Services & Tutor Schedule hooks', () => {
    it('covers loading, error, and refetch for useMyServicesQuery and useMyServiceQuery', async () => {
      const listDeferred = deferred<never>();
      const networkErr = new Error('Network down');
      const sampleService = {
        id: 'svc-mine-1',
        tutor: { id: 'tutor-1', fullName: 'Kevin Tenorio' },
        title: 'Databases',
        subject: 'SQL',
        description: 'PostgreSQL',
        modality: 'VIRTUAL' as const,
        meetingPoint: null,
        currency: 'USD' as const,
        hourlyPriceCents: 0,
        sessionPriceCents: 0,
        durationMinutes: 60,
        nextAvailableSlotAt: null,
        freeSlotCount: 2,
        createdAt: '2026-12-10T10:00:00Z',
      };

      const port: TutorServicesPort = {
        listMine: vi
          .fn()
          .mockReturnValueOnce(listDeferred.promise)
          .mockRejectedValueOnce(networkErr)
          .mockResolvedValueOnce([sampleService]),
        getMine: vi
          .fn()
          .mockRejectedValueOnce(new ServiceNotFoundError('svc-mine-1'))
          .mockResolvedValueOnce(sampleService),
        create: vi.fn(),
        update: vi.fn(),
      };

      const { Wrapper } = createTestWrapper();
      const listHook = renderHook(() => useMyServicesQuery(port), { wrapper: Wrapper });

      expect(listHook.result.current.isLoading).toBe(true);

      await act(async () => {
        listDeferred.reject(networkErr);
      });

      await waitFor(() => expect(listHook.result.current.isError).toBe(true), { timeout: 3000 });

      await act(async () => {
        await listHook.result.current.refetch();
      });

      await waitFor(() => expect(listHook.result.current.isSuccess).toBe(true));
      expect(listHook.result.current.data).toHaveLength(1);

      const detailHook = renderHook(() => useMyServiceQuery('svc-mine-1', port), {
        wrapper: Wrapper,
      });

      await waitFor(() => expect(detailHook.result.current.isError).toBe(true));
      expect(detailHook.result.current.error).toBeInstanceOf(ServiceNotFoundError);
      expect(port.getMine).toHaveBeenCalledTimes(1);

      await act(async () => {
        await detailHook.result.current.refetch();
      });

      await waitFor(() => expect(detailHook.result.current.isSuccess).toBe(true));
      expect(detailHook.result.current.data?.id).toBe('svc-mine-1');
    });

    it('covers loading, error, and refetch for usePublicSettingsQuery', async () => {
      const settingsDeferred = deferred<never>();
      const port: PublicSettingsPort = {
        getPublic: vi
          .fn()
          .mockReturnValueOnce(settingsDeferred.promise)
          .mockResolvedValueOnce({ maxHourlyPriceCents: 0, paidBookingsEnabled: false }),
      };

      const { Wrapper } = createTestWrapper();
      const { result } = renderHook(() => usePublicSettingsQuery(port), { wrapper: Wrapper });

      expect(result.current.isLoading).toBe(true);

      await act(async () => {
        settingsDeferred.reject(new Error('Settings unavailable'));
      });

      await waitFor(() => expect(result.current.isError).toBe(true));

      await act(async () => {
        await result.current.refetch();
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data?.paidBookingsEnabled).toBe(false);
    });

    it('covers loading, error, and refetch for useWeekSlotsQuery', async () => {
      const slotsDeferred = deferred<never>();
      const scheduleErr = new Error('Schedule load failed');
      const weekStart = new Date(2026, 11, 14, 0, 0, 0);
      const port: TutorSchedulePort = {
        list: vi
          .fn()
          .mockReturnValueOnce(slotsDeferred.promise)
          .mockRejectedValueOnce(scheduleErr)
          .mockResolvedValueOnce([
            {
              id: 'slot-week-1',
              serviceId: 'svc-1',
              serviceTitle: 'Calculus I',
              startsAt: '2026-12-14T15:00:00Z',
              endsAt: '2026-12-14T16:00:00Z',
              status: 'FREE',
            },
          ]),
        add: vi.fn(),
        remove: vi.fn(),
      };

      const { Wrapper } = createTestWrapper();
      const { result } = renderHook(() => useWeekSlotsQuery(weekStart, port), {
        wrapper: Wrapper,
      });

      expect(result.current.isLoading).toBe(true);

      await act(async () => {
        slotsDeferred.reject(scheduleErr);
      });

      await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 3000 });

      await act(async () => {
        await result.current.refetch();
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toHaveLength(1);
    });
  });
});