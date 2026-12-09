import { useQuery } from '@tanstack/react-query';
import { serviceDetailMockAdapter } from '@/adapters';
import { ServiceNotFoundError } from '@/ports';
import type { Page, ScheduleResponse, ServiceDetailPort, ServiceResponse } from '@/ports';

export const serviceDetailKeys = {
  all: ['services', 'detail'] as const,
  detail: (serviceId: string) => [...serviceDetailKeys.all, serviceId] as const,
  schedules: (serviceId: string) => [...serviceDetailKeys.detail(serviceId), 'schedules'] as const,
};

/** Loads one service; a missing service is not retried because it will not appear by itself. */
export function useServiceDetailQuery(
  serviceId: string,
  port: ServiceDetailPort = serviceDetailMockAdapter,
) {
  return useQuery<ServiceResponse, Error>({
    queryKey: serviceDetailKeys.detail(serviceId),
    queryFn: ({ signal }) => port.getById(serviceId, signal),
    retry: (count, error) => !(error instanceof ServiceNotFoundError) && count < 1,
  });
}

/** Loads the future slots of a service, ordered by start time. */
export function useServiceSchedulesQuery(
  serviceId: string,
  port: ServiceDetailPort = serviceDetailMockAdapter,
) {
  return useQuery<Page<ScheduleResponse>, Error>({
    queryKey: serviceDetailKeys.schedules(serviceId),
    queryFn: ({ signal }) => port.listSchedules(serviceId, signal),
  });
}
