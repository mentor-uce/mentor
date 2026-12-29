import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { publicSettingsApiAdapter, tutorServicesApiAdapter } from '@/adapters';
import { queryKeys } from '@/app/queryKeys';
import { ServiceNotFoundError } from '@/ports';
import type {
  PublicSettings,
  PublicSettingsPort,
  ServiceFormValues,
  ServiceStatus,
  TutorServiceResponse,
  TutorServicesPort,
} from '@/ports';
import { shouldRetryQuery } from '@/app/queryClient';

export const tutorServiceKeys = queryKeys.tutorServices;

/** The signed-in tutor's services ("Mis servicios"). */
export function useMyServicesQuery(port: TutorServicesPort = tutorServicesApiAdapter) {
  return useQuery<TutorServiceResponse[], Error>({
    queryKey: queryKeys.tutorServices.list(),
    queryFn: () => port.listMine(),
    retry: shouldRetryQuery,
  });
}

/** One of the tutor's services; a missing service is final, so it is not retried. */
export function useMyServiceQuery(
  serviceId: string | undefined,
  port: TutorServicesPort = tutorServicesApiAdapter,
) {
  return useQuery<TutorServiceResponse, Error>({
    queryKey: queryKeys.tutorServices.detail(serviceId ?? ''),
    queryFn: () => port.getMine(serviceId ?? ''),
    enabled: Boolean(serviceId),
    retry: (count, error) => !(error instanceof ServiceNotFoundError) && count < 1,
  });
}

/** Limits and flags of `GET /settings/public` that drive the form validation. */
export function usePublicSettingsQuery(port: PublicSettingsPort = publicSettingsApiAdapter) {
  return useQuery<PublicSettings, Error>({
    queryKey: queryKeys.tutorServices.settings(),
    queryFn: () => port.getPublic(),
    staleTime: 5 * 60 * 1000,
  });
}

/** Creates (no `serviceId`) or updates a service, then refreshes the list and public catalog. */
export function useSaveServiceMutation(
  serviceId: string | undefined,
  port: TutorServicesPort = tutorServicesApiAdapter,
) {
  const client = useQueryClient();
  return useMutation<TutorServiceResponse, Error, ServiceFormValues>({
    mutationFn: (values) => (serviceId ? port.update(serviceId, values) : port.create(values)),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.tutorServices.all }),
        client.invalidateQueries({ queryKey: queryKeys.services.all }),
      ]);
    },
  });
}

/**
 * Publishes or pauses a service with an optimistic update of "Mis servicios".
 * The previous list is restored when the API rejects the change; the public catalog
 * is refreshed afterwards because a paused service disappears from the search.
 */
export function useServiceStatusMutation(port: TutorServicesPort = tutorServicesApiAdapter) {
  const client = useQueryClient();
  const listKey = queryKeys.tutorServices.list();
  return useMutation<
    TutorServiceResponse,
    Error,
    { serviceId: string; status: ServiceStatus },
    { previous?: TutorServiceResponse[] }
  >({
    mutationFn: ({ serviceId, status }) => port.setStatus(serviceId, status),
    onMutate: async ({ serviceId, status }) => {
      await client.cancelQueries({ queryKey: listKey });
      const previous = client.getQueryData<TutorServiceResponse[]>(listKey);
      client.setQueryData<TutorServiceResponse[]>(listKey, (list) =>
        list?.map((s) => (s.id === serviceId ? { ...s, status } : s)),
      );
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) client.setQueryData(listKey, context.previous);
    },
    onSettled: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.tutorServices.all }),
        client.invalidateQueries({ queryKey: queryKeys.services.all }),
      ]);
    },
  });
}
