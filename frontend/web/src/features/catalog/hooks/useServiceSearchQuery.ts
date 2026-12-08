import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { servicesMockAdapter } from '@/adapters';
import type {
  Page,
  ServiceResponse,
  ServiceSearchFilters,
  ServicesPort,
} from '@/ports';

export const serviceSearchKeys = {
  all: ['services'] as const,
  search: (filters: ServiceSearchFilters) => [...serviceSearchKeys.all, 'search', filters] as const,
};

/** Searches tutoring services with filters and 0-indexed pagination. */
export function useServiceSearchQuery(
  filters: ServiceSearchFilters,
  port: ServicesPort = servicesMockAdapter,
) {
  return useQuery<Page<ServiceResponse>, Error>({
    queryKey: serviceSearchKeys.search(filters),
    queryFn: ({ signal }) => port.search(filters, signal),
    placeholderData: keepPreviousData,
  });
}
