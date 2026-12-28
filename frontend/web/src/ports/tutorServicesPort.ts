/**
 * Tutor-side services port: the "My services" list and the create / edit form (MEN-100).
 * The request shape follows the `ServiceDto` fields of the F2/F3 contract and the real
 * `/api/v1/services` endpoints of MEN-98 (MEN-102). Publishing / hiding a service is out of
 * this sprint, so the API has no `active` flag.
 */
import type { ServiceModality, ServiceResponse } from './servicesPort';

/** `ACTIVE` services are in the public search; `PAUSED` ones are hidden and cannot be booked. */
export type ServiceStatus = 'ACTIVE' | 'PAUSED';

/** A service owned by the signed-in tutor. */
export interface TutorServiceResponse extends ServiceResponse {
  /** Publication status (`PATCH /services/{id}/status`). */
  readonly status: ServiceStatus;
  /** Number of AVAILABLE slots linked to the service ("N libres" in the Figma list). */
  readonly freeSlotCount: number;
}

/** Fields the tutor edits in the "Create / edit service" form. */
export interface ServiceFormValues {
  readonly subject: string;
  readonly title: string;
  readonly description: string;
  readonly modality: ServiceModality;
  /** Required for IN_PERSON, must be empty for VIRTUAL. */
  readonly meetingPoint: string;
  readonly durationMinutes: number;
  /** `null` or 0 publishes a free service. */
  readonly hourlyPriceCents: number | null;
}

/** Public limits of `GET /settings/public` used to validate the form (MEN-99). */
export interface PublicSettings {
  readonly maxHourlyPriceCents: number | null;
  readonly paidBookingsEnabled: boolean;
}

export interface TutorServicesPort {
  listMine(): Promise<TutorServiceResponse[]>;
  /** Rejects with `ServiceNotFoundError` when the service is not one of the tutor's. */
  getMine(serviceId: string): Promise<TutorServiceResponse>;
  create(values: ServiceFormValues): Promise<TutorServiceResponse>;
  update(serviceId: string, values: ServiceFormValues): Promise<TutorServiceResponse>;
  /** Publishes (`ACTIVE`) or pauses (`PAUSED`) a service owned by the tutor. */
  setStatus(serviceId: string, status: ServiceStatus): Promise<TutorServiceResponse>;
}

export interface PublicSettingsPort {
  getPublic(): Promise<PublicSettings>;
}
