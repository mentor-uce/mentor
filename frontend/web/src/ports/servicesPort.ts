/**
 * Tutoring services port (API Contracts v2.1, `GET /api/v1/services`).
 * UI code depends on this interface; MEN-115 swaps the mock adapter for the real API.
 */

export type ServiceModality = 'PRESENCIAL' | 'VIRTUAL';

export interface ServiceTutorSummary {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly avatarUrl: string | null;
  readonly ratingAverage: number | null;
  readonly ratingCount: number;
}

export interface ServiceResponse {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly subject: {
    readonly id: string;
    readonly name: string;
    readonly categoryName: string;
  };
  readonly modality: ServiceModality;
  readonly meetingPoint: string | null;
  readonly durationMinutes: number;
  readonly hourlyPriceCents: number | null;
  /** Total session price computed by the backend (0 = free). Never recalculated in the UI. */
  readonly sessionPriceCents: number;
  readonly status: 'ACTIVE' | 'PAUSED';
  readonly moderationStatus: 'APPROVED' | 'HIDDEN';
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

export type PriceFilter = 'FREE' | 'UP_TO_4' | 'UP_TO_8';
export type DayPeriod = 'MORNING' | 'AFTERNOON' | 'NIGHT';

/** UI filter state mirroring the Figma "Buscar tutorías" filters. */
export interface ServiceSearchFilters {
  readonly q?: string;
  readonly subjectId?: string;
  readonly categoryId?: string;
  readonly modality?: ServiceModality;
  readonly price?: PriceFilter;
  readonly minRating?: 4 | 4.5;
  readonly period?: DayPeriod;
  readonly sort?: string;
  readonly page?: number;
  readonly size?: number;
}

export interface ServiceSubjectOption {
  readonly id: string;
  readonly name: string;
}

export interface ServicesPort {
  search(filters: ServiceSearchFilters, signal?: AbortSignal): Promise<Page<ServiceResponse>>;
  listSubjects(signal?: AbortSignal): Promise<ServiceSubjectOption[]>;
}
