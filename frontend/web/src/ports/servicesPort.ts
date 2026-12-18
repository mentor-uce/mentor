/**
 * Tutoring services port (F2/F3 contract, `GET /api/v1/services`).
 * UI code depends on this interface; the real REST adapter (MEN-115) is the default and the mock
 * adapter stays for Storybook and tests.
 */

export type ServiceModality = 'VIRTUAL' | 'IN_PERSON';

export interface ServiceTutorSummary {
  readonly id: string;
  readonly fullName: string | null;
}

/** `ServiceDto` of the F2/F3 contract (MEN-124). */
export interface ServiceResponse {
  readonly id: string;
  readonly subject: string;
  readonly title: string;
  readonly description: string;
  readonly modality: ServiceModality;
  readonly meetingPoint: string | null;
  readonly durationMinutes: number;
  readonly hourlyPriceCents: number | null;
  /** Total session price computed by the backend (0 = free). Never recalculated in the UI. */
  readonly sessionPriceCents: number;
  readonly currency: 'USD';
  readonly tutor: ServiceTutorSummary;
  readonly nextAvailableSlotAt: string | null;
  readonly createdAt: string;
}

export interface Page<T> {
  readonly content: T[];
  readonly page: number;
  readonly size: number;
  readonly totalElements: number;
  readonly totalPages: number;
}

/** UI filter state; maps to the minimum `GET /services` inputs of the F2/F3 contract. */
export interface ServiceSearchFilters {
  readonly subject?: string;
  readonly modality?: ServiceModality;
  readonly sort?: string;
  readonly page?: number;
  readonly size?: number;
}

export interface ServicesPort {
  search(filters: ServiceSearchFilters, signal?: AbortSignal): Promise<Page<ServiceResponse>>;
}

/** `ScheduleDto` of the F2/F3 contract: one future bookable slot linked to a service (D8). */
export interface ScheduleResponse {
  readonly id: string;
  readonly serviceId: string;
  /** ISO-8601 UTC instants. */
  readonly startsAt: string;
  readonly endsAt: string;
  readonly status: 'AVAILABLE' | 'RESERVED';
}

/** Raised when `GET /services/{serviceId}` answers 404. */
export class ServiceNotFoundError extends Error {
  constructor(serviceId: string) {
    super(`Service ${serviceId} was not found`);
    this.name = 'ServiceNotFoundError';
  }
}

/**
 * Service detail port (F2/F3 contract): `GET /services/{serviceId}` and
 * `GET /services/{serviceId}/schedules`, served by the real REST adapter since MEN-115.
 */
export interface ServiceDetailPort {
  /** Rejects with `ServiceNotFoundError` when the service does not exist. */
  getById(serviceId: string, signal?: AbortSignal): Promise<ServiceResponse>;
  /** Future slots ordered by `startsAt` then `id`; an empty page when there are none. */
  listSchedules(serviceId: string, signal?: AbortSignal): Promise<Page<ScheduleResponse>>;
}
