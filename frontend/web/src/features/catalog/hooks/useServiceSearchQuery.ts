import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { servicesApiAdapter } from '@/adapters';
import { queryKeys } from '@/app/queryKeys';
import type {
  Page,
  ServiceResponse,
  ServiceSearchFilters,
  ServicesPort,
} from '@/ports';

export const serviceSearchKeys = queryKeys.services;

/** Searches tutoring services with filters and 0-indexed pagination. */
export function useServiceSearchQuery(
  filters: ServiceSearchFilters,
  port: ServicesPort = servicesApiAdapter,
) {
  return useQuery<Page<ServiceResponse>, Error>({
    queryKey: queryKeys.services.list(filters),
    queryFn: ({ signal }) => port.search(filters, signal),
    placeholderData: keepPreviousData,
  });
}