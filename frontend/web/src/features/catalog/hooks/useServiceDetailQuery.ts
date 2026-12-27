import { useQuery } from '@tanstack/react-query';
import { serviceDetailApiAdapter } from '@/adapters';
import { queryKeys } from '@/app/queryKeys';
import { ServiceNotFoundError } from '@/ports';
import type { Page, ScheduleResponse, ServiceDetailPort, ServiceResponse } from '@/ports';

export const serviceDetailKeys = queryKeys.services;

/** Loads one service; a missing service is not retried because it will not appear by itself. */
export function useServiceDetailQuery(
  serviceId: string,
  port: ServiceDetailPort = serviceDetailApiAdapter,
) {
  return useQuery<ServiceResponse, Error>({
    queryKey: queryKeys.services.detail(serviceId),
    queryFn: ({ signal }) => port.getById(serviceId, signal),
    retry: (count, error) => !(error instanceof ServiceNotFoundError) && count < 1,
  });
}

/** Loads the future slots of a service, ordered by start time. */
export function useServiceSchedulesQuery(
  serviceId: string,
  port: ServiceDetailPort = serviceDetailApiAdapter,
) {
  return useQuery<Page<ScheduleResponse>, Error>({
    queryKey: queryKeys.services.schedules(serviceId),
    queryFn: ({ signal }) => port.listSchedules(serviceId, signal),
  });
}