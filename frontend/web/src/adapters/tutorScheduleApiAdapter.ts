import { SlotOverlapError } from '@/ports';
import type { NewSlotValues, TutorSchedulePort, TutorSlot, TutorSlotStatus } from '@/ports';
import { httpClient, normalizeApiError } from '@/services/api';

/** `ScheduleResponse` of `/api/v1/schedules` (MEN-106): the `ScheduleDto` of the F2/F3 contract. */
interface ScheduleApiDto {
  readonly id: string;
  readonly serviceId: string | null;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly status: TutorSlotStatus;
}

/** Only the fields of a tutor service the schedule needs: its id and title. */
interface ServiceTitleDto {
  readonly id: string;
  readonly title: string;
}

interface PageApiDto<T> {
  readonly content: readonly T[];
}

/** Largest page the API allows; a tutor owns far fewer services than this. */
const SERVICES_PAGE_SIZE = 100;
const UNKNOWN_SERVICE_TITLE = 'Servicio';

function toSlot(dto: ScheduleApiDto, titles: ReadonlyMap<string, string>): TutorSlot {
  return {
    id: dto.id,
    serviceId: dto.serviceId ?? '',
    serviceTitle: (dto.serviceId && titles.get(dto.serviceId)) || UNKNOWN_SERVICE_TITLE,
    startsAt: dto.startsAt,
    endsAt: dto.endsAt,
    status: dto.status,
  };
}

/**
 * `TutorSchedulePort` over the real schedule endpoints: `GET /schedules/mine`,
 * `POST /schedules` and `DELETE /schedules/{id}` (MEN-106). The API has no date range, so the week
 * is cut here, and the service titles come from `GET /services/mine`.
 */
export class TutorScheduleApiAdapter implements TutorSchedulePort {
  private async serviceTitles(): Promise<Map<string, string>> {
    const response = await httpClient.get<PageApiDto<ServiceTitleDto>>('/services/mine', {
      params: { page: 0, size: SERVICES_PAGE_SIZE },
    });
    return new Map((response.data?.content ?? []).map((service) => [service.id, service.title]));
  }

  async list(from: Date, to: Date): Promise<TutorSlot[]> {
    const [slots, titles] = await Promise.all([
      httpClient.get<readonly ScheduleApiDto[]>('/schedules/mine'),
      this.serviceTitles(),
    ]);
    return (slots.data ?? [])
      .filter((slot) => {
        const start = new Date(slot.startsAt).getTime();
        return start >= from.getTime() && start < to.getTime();
      })
      .map((slot) => toSlot(slot, titles))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.id.localeCompare(b.id));
  }

  /** The end is the start plus the duration; a 409 means the slot overlaps another one. */
  async add(values: NewSlotValues): Promise<TutorSlot> {
    const startsAt = new Date(values.startsAt);
    const endsAt = new Date(startsAt.getTime() + values.durationMinutes * 60_000);
    try {
      const response = await httpClient.post<ScheduleApiDto>('/schedules', {
        serviceId: values.serviceId,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
      });
      return toSlot(response.data, await this.serviceTitles());
    } catch (error) {
      if (normalizeApiError(error).statusCode === 409) throw new SlotOverlapError();
      throw error;
    }
  }

  async remove(slotId: string): Promise<void> {
    await httpClient.delete(`/schedules/${slotId}`);
  }
}

export const tutorScheduleApiAdapter: TutorSchedulePort = new TutorScheduleApiAdapter();
