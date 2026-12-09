import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { publicSettingsMockAdapter, tutorServicesMockAdapter } from '@/adapters';
import { ServiceNotFoundError } from '@/ports';
import type {
  PublicSettings,
  PublicSettingsPort,
  ServiceFormValues,
  TutorServiceResponse,
  TutorServicesPort,
} from '@/ports';

export const tutorServiceKeys = {
  all: ['tutor-services'] as const,
  list: () => [...tutorServiceKeys.all, 'list'] as const,
  detail: (id: string) => [...tutorServiceKeys.all, 'detail', id] as const,
  settings: () => ['public-settings'] as const,
};

/** The signed-in tutor's services ("Mis servicios"). */
export function useMyServicesQuery(port: TutorServicesPort = tutorServicesMockAdapter) {
  return useQuery<TutorServiceResponse[], Error>({
    queryKey: tutorServiceKeys.list(),
    queryFn: () => port.listMine(),
    retry: 1,
  });
}

/** One of the tutor's services; a missing service is final, so it is not retried. */
export function useMyServiceQuery(
  serviceId: string | undefined,
  port: TutorServicesPort = tutorServicesMockAdapter,
) {
  return useQuery<TutorServiceResponse, Error>({
    queryKey: tutorServiceKeys.detail(serviceId ?? ''),
    queryFn: () => port.getMine(serviceId ?? ''),
    enabled: Boolean(serviceId),
    retry: (count, error) => !(error instanceof ServiceNotFoundError) && count < 1,
  });
}

/** Limits and flags of `GET /settings/public` that drive the form validation. */
export function usePublicSettingsQuery(port: PublicSettingsPort = publicSettingsMockAdapter) {
  return useQuery<PublicSettings, Error>({
    queryKey: tutorServiceKeys.settings(),
    queryFn: () => port.getPublic(),
    staleTime: 5 * 60 * 1000,
  });
}

/** Creates (no `serviceId`) or updates a service, then refreshes the list. */
export function useSaveServiceMutation(
  serviceId: string | undefined,
  port: TutorServicesPort = tutorServicesMockAdapter,
) {
  const client = useQueryClient();
  return useMutation<TutorServiceResponse, Error, ServiceFormValues>({
    mutationFn: (values) => (serviceId ? port.update(serviceId, values) : port.create(values)),
    onSuccess: () => client.invalidateQueries({ queryKey: tutorServiceKeys.all }),
  });
}

/** Publishes or hides a service. */
export function useToggleActiveMutation(port: TutorServicesPort = tutorServicesMockAdapter) {
  const client = useQueryClient();
  return useMutation<TutorServiceResponse, Error, { serviceId: string; active: boolean }>({
    mutationFn: ({ serviceId, active }) => port.setActive(serviceId, active),
    onSuccess: () => client.invalidateQueries({ queryKey: tutorServiceKeys.all }),
  });
}
