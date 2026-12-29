import type { ServiceSearchFilters } from '@/ports';

/**
 * Centralized TanStack Query key factory for the entire Mentor Web SPA (MEN-175).
 * Every `useQuery`, `setQueryData`, and `invalidateQueries` call must derive its
 * key from this object so cache invalidation stays consistent across features.
 */
export const queryKeys = {
  gateway: {
    all: ['gateway'] as const,
    hello: () => [...queryKeys.gateway.all, 'hello'] as const,
  },
  identity: {
    all: ['identity'] as const,
    me: () => [...queryKeys.identity.all, 'me'] as const,
    publicProfile: (userId: string) =>
      [...queryKeys.identity.all, 'public-profile', userId] as const,
  },
  catalog: {
    all: ['catalog'] as const,
    subjects: () => [...queryKeys.catalog.all, 'subjects'] as const,
    categories: () => [...queryKeys.catalog.all, 'categories'] as const,
  },
  services: {
    all: ['services'] as const,
    list: (filters: ServiceSearchFilters) =>
      [...queryKeys.services.all, 'search', filters] as const,
    search: (filters: ServiceSearchFilters) =>
      [...queryKeys.services.all, 'search', filters] as const,
    details: () => [...queryKeys.services.all, 'detail'] as const,
    detail: (serviceId: string) =>
      [...queryKeys.services.details(), serviceId] as const,
    schedules: (serviceId: string) =>
      [...queryKeys.services.detail(serviceId), 'schedules'] as const,
  },
  tutorServices: {
    all: ['tutor-services'] as const,
    list: () => [...queryKeys.tutorServices.all, 'list'] as const,
    detail: (id: string) => [...queryKeys.tutorServices.all, 'detail', id] as const,
    settings: () => ['public-settings'] as const,
  },
  tutorSchedule: {
    all: ['tutor-schedule'] as const,
    week: (weekStart: Date) =>
      [...queryKeys.tutorSchedule.all, weekStart.toISOString()] as const,
  },
  bookings: {
    all: ['bookings'] as const,
    mine: (filters?: Record<string, unknown>) =>
      filters
        ? ([...queryKeys.bookings.all, 'mine', filters] as const)
        : ([...queryKeys.bookings.all, 'mine'] as const),
  },
  session: {
    all: ['session'] as const,
    booking: (bookingId: string) => [...queryKeys.session.all, 'booking', bookingId] as const,
    room: (bookingId: string) => [...queryKeys.session.all, 'room', bookingId] as const,
  },
  realtime: {
    notifications: ['notifications'] as const,
    reservations: ['reservations'] as const,
    payments: ['payments'] as const,
  },
} as const;