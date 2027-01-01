import { ServiceNotFoundError } from '@/ports';
import type {
  PublicSettings,
  PublicSettingsPort,
  ServiceFormValues,
  ServiceModality,
  ServiceStatus,
  TutorServiceResponse,
  TutorServicesPort,
} from '@/ports';
import { httpClient } from '@/services/api';

/** `ServiceResponse` of `/api/v1/services` (MEN-98), the `ServiceDto` of the F2/F3 contract. */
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
  readonly freeSlotCount?: number | null;
  /** Absent on older backends, which only list active services. */
  readonly status?: ServiceStatus | null;
  readonly createdAt: string;
}

/** Page envelope returned by the list endpoints (`PageDto`). */
interface PageApiDto<T> {
  readonly content: readonly T[];
}

/** Request body of `POST /services` and `PUT /services/{id}`. */
interface ServiceRequestBody {
  readonly title: string;
  readonly subject: string;
  readonly description: string;
  readonly modality: ServiceModality;
  readonly meetingPoint: string | null;
  readonly hourlyPriceCents: number;
  readonly durationMinutes: number;
}

/** Largest page the tutor's list asks for; a tutor owns far fewer services than this. */
const MINE_PAGE_SIZE = 100;

function mapService(dto: ServiceApiDto): TutorServiceResponse {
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
    freeSlotCount: dto.freeSlotCount ?? 0,
    status: dto.status ?? 'ACTIVE',
  };
}

/** The API expects a number: a free service is `0`, and VIRTUAL never sends a meeting point. */
function toRequestBody(values: ServiceFormValues): ServiceRequestBody {
  return {
    title: values.title.trim(),
    subject: values.subject.trim(),
    description: values.description.trim(),
    modality: values.modality,
    meetingPoint: values.modality === 'IN_PERSON' ? values.meetingPoint.trim() : null,
    hourlyPriceCents: values.hourlyPriceCents ?? 0,
    durationMinutes: values.durationMinutes,
  };
}

/**
 * `TutorServicesPort` over the real service endpoints: `GET /services/mine`,
 * `POST /services`, `PUT /services/{id}` (MEN-98) and `PATCH /services/{id}/status` (MEN-264).
 */
export class TutorServicesApiAdapter implements TutorServicesPort {
  async listMine(): Promise<TutorServiceResponse[]> {
    const response = await httpClient.get<PageApiDto<ServiceApiDto>>(
      '/services/mine',
      { params: { page: 0, size: MINE_PAGE_SIZE } },
    );
    return (response.data?.content ?? []).map(mapService);
  }

  /** Looks the service up in the tutor's own list, so a service of someone else is "not found". */
  async getMine(serviceId: string): Promise<TutorServiceResponse> {
    const found = (await this.listMine()).find((service) => service.id === serviceId);
    if (!found) throw new ServiceNotFoundError(serviceId);
    return found;
  }

  async create(values: ServiceFormValues): Promise<TutorServiceResponse> {
    const response = await httpClient.post<ServiceApiDto>('/services', toRequestBody(values));
    return mapService(response.data);
  }

  async update(serviceId: string, values: ServiceFormValues): Promise<TutorServiceResponse> {
    const response = await httpClient.put<ServiceApiDto>(
      `/services/${serviceId}`,
      toRequestBody(values),
    );
    return mapService(response.data);
  }

  async setStatus(serviceId: string, status: ServiceStatus): Promise<TutorServiceResponse> {
    const response = await httpClient.patch<ServiceApiDto>(`/services/${serviceId}/status`, {
      status,
    });
    return mapService(response.data);
  }
}

export const tutorServicesApiAdapter: TutorServicesPort = new TutorServicesApiAdapter();

/** `PublicSettingsPort` over `GET /settings/public` (MEN-99). */
export class PublicSettingsApiAdapter implements PublicSettingsPort {
  async getPublic(): Promise<PublicSettings> {
    const response = await httpClient.get<PublicSettings>('/settings/public');
    return {
      maxHourlyPriceCents: response.data.maxHourlyPriceCents ?? null,
      paidBookingsEnabled: Boolean(response.data.paidBookingsEnabled),
    };
  }
}

export const publicSettingsApiAdapter: PublicSettingsPort = new PublicSettingsApiAdapter();
