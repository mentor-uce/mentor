/**
 * Tutoring services port (F2/F3 contract, `GET /api/v1/services`).
 * UI code depends on this interface; MEN-115 swaps the mock adapter for the real API.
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
