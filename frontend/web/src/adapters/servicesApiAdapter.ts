import { ServiceNotFoundError } from '@/ports';
import type {
  Page,
  ScheduleResponse,
  ServiceDetailPort,
  ServiceModality,
  ServiceResponse,
  ServiceSearchFilters,
  ServicesPort,
} from '@/ports';
import { httpClient, normalizeApiError } from '@/services/api';

/** `ServiceResponse` of `/api/v1/services`, the `ServiceDto` of the F2/F3 contract (MEN-98). */
interface ServiceApiDto {
  readonly id: string;
  readonly tutor: { readonly id: string; readonly fullName: string | null };
  readonly title: string;
  readonly subject: string;
  readonly description: string;
  readonly modality: ServiceModality;
  readonly meetingPoint: string | null;
  readonly currency: 'USD';
  readonly hourlyPriceCents: number | null;
  readonly sessionPriceCents: number;
  readonly durationMinutes: number;
  readonly nextAvailableSlotAt: string | null;
  readonly createdAt: string;
}

/** `ScheduleResponse` of `/api/v1/services/{id}/schedules` (MEN-111). */
interface ScheduleApiDto {
  readonly id: string;
  readonly serviceId: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly status: 'AVAILABLE' | 'RESERVED';
}

/** `PageDto` envelope of the list endpoints. */
interface PageApiDto<T> {
  readonly content: readonly T[];
  readonly page: number;
  readonly size: number;
  readonly totalElements: number;
  readonly totalPages: number;
}

/** Largest page the API allows; a service has far fewer future slots than this. */
const SCHEDULES_PAGE_SIZE = 100;

function mapService(dto: ServiceApiDto): ServiceResponse {
  return {
    id: dto.id,
    subject: dto.subject,
    title: dto.title,
    description: dto.description,
    modality: dto.modality,
    meetingPoint: dto.meetingPoint,
    durationMinutes: dto.durationMinutes,
    hourlyPriceCents: dto.hourlyPriceCents,
    sessionPriceCents: dto.sessionPriceCents,
    currency: dto.currency,
    tutor: dto.tutor,
    nextAvailableSlotAt: dto.nextAvailableSlotAt,
    createdAt: dto.createdAt,
  };
}

function mapSchedule(dto: ScheduleApiDto): ScheduleResponse {
  return {
    id: dto.id,
    serviceId: dto.serviceId,
    startsAt: dto.startsAt,
    endsAt: dto.endsAt,
    status: dto.status,
  };
}

function mapPage<D, T>(page: PageApiDto<D>, map: (dto: D) => T): Page<T> {
  return {
    content: (page.content ?? []).map(map),
    page: page.page,
    size: page.size,
    totalElements: page.totalElements,
    totalPages: page.totalPages,
  };
}

/** Only the filters the user set are sent, so the backend defaults apply to the rest. */
function toSearchParams(filters: ServiceSearchFilters): Record<string, string | number> {
  const params: Record<string, string | number> = {
    page: filters.page ?? 0,
    size: filters.size ?? 20,
  };
  const subject = filters.subject?.trim();
  if (subject) params.subject = subject;
  if (filters.modality) params.modality = filters.modality;
  if (filters.sort) params.sort = filters.sort;
  return params;
}

/** `ServicesPort` over `GET /api/v1/services` (MEN-111): the public catalog search. */
export class ServicesApiAdapter implements ServicesPort {
  async search(filters: ServiceSearchFilters, signal?: AbortSignal): Promise<Page<ServiceResponse>> {
    const response = await httpClient.get<PageApiDto<ServiceApiDto>>('/services', {
      params: toSearchParams(filters),
      signal,
    });
    return mapPage(response.data, mapService);
  }
}

export const servicesApiAdapter: ServicesPort = new ServicesApiAdapter();

/**
 * `ServiceDetailPort` over `GET /services/{id}` and `GET /services/{id}/schedules`.
 * A 404 on the detail becomes `ServiceNotFoundError`, which the page shows as "not found".
 */
export class ServiceDetailApiAdapter implements ServiceDetailPort {
  async getById(serviceId: string, signal?: AbortSignal): Promise<ServiceResponse> {
    try {
      const response = await httpClient.get<ServiceApiDto>(`/services/${serviceId}`, { signal });
      return mapService(response.data);
    } catch (error) {
      if (normalizeApiError(error).statusCode === 404) throw new ServiceNotFoundError(serviceId);
      throw error;
    }
  }

  async listSchedules(serviceId: string, signal?: AbortSignal): Promise<Page<ScheduleResponse>> {
    const response = await httpClient.get<PageApiDto<ScheduleApiDto>>(
      `/services/${serviceId}/schedules`,
      { params: { page: 0, size: SCHEDULES_PAGE_SIZE }, signal },
    );
    return mapPage(response.data, mapSchedule);
  }
}

export const serviceDetailApiAdapter: ServiceDetailPort = new ServiceDetailApiAdapter();
