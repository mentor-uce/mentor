/**
 * Tutor-side services port: the "My services" list and the create / edit form (MEN-100).
 * The request shape follows the `ServiceDto` fields of the F2/F3 contract; MEN-102 swaps the
 * mock adapter for the real API once the service endpoints of MEN-98 are available.
 */
import type { ServiceModality, ServiceResponse } from './servicesPort';

/** A service owned by the signed-in tutor. `active` false means hidden from the catalog. */
export interface TutorServiceResponse extends ServiceResponse {
  readonly active: boolean;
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
  /** Publishes (`true`) or hides (`false`) the service. */
  setActive(serviceId: string, active: boolean): Promise<TutorServiceResponse>;
}

export interface PublicSettingsPort {
  getPublic(): Promise<PublicSettings>;
}
