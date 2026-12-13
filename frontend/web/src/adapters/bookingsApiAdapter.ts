import { DuplicateBookingError, SlotTakenError } from '@/ports';
import type {
  BookingResponse,
  BookingsPort,
  BookingStatus,
  CreateBookingOptions,
  CreateBookingPayload,
} from '@/ports';
import { buildApiRequestConfig, httpClient, normalizeApiError } from '@/services/api';

interface BookingApiDto {
  readonly id: string;
  readonly serviceId: string;
  readonly slotId: string;
  readonly studentKeycloakId: string;
  readonly tutorKeycloakId: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly note: string | null;
  readonly agreedPriceCents: number;
  readonly paymentRequired: boolean;
  readonly status: BookingStatus;
  readonly allowedActions?: readonly string[];
  readonly createdAt: string;
}

function mapBooking(dto: BookingApiDto): BookingResponse {
  return {
    id: dto.id,
    serviceId: dto.serviceId,
    slotId: dto.slotId,
    studentKeycloakId: dto.studentKeycloakId,
    tutorKeycloakId: dto.tutorKeycloakId,
    startsAt: dto.startsAt,
    endsAt: dto.endsAt,
    note: dto.note ?? null,
    agreedPriceCents: dto.agreedPriceCents,
    paymentRequired: dto.paymentRequired,
    status: dto.status,
    allowedActions: dto.allowedActions ?? [],
    createdAt: dto.createdAt,
  };
}

/**
 * `BookingsPort` implementation over `POST /api/v1/bookings` (Contract 2.3.1 / MEN-189).
 * Sends `{ serviceId, slotId }` with the per-attempt `Idempotency-Key` header and translates
 * 409 conflict codes (`SLOT_TAKEN` and `DUPLICATE_BOOKING`) into domain errors.
 */
export class BookingsApiAdapter implements BookingsPort {
  async createBooking(
    payload: CreateBookingPayload,
    options: CreateBookingOptions,
  ): Promise<BookingResponse> {
    try {
      const response = await httpClient.post<BookingApiDto>(
        '/bookings',
        {
          serviceId: payload.serviceId,
          slotId: payload.slotId,
          ...(payload.note !== undefined ? { note: payload.note } : {}),
        },
        buildApiRequestConfig({
          idempotencyKey: options.idempotencyKey,
          signal: options.signal,
        }),
      );
      return mapBooking(response.data);
    } catch (error) {
      const normalized = normalizeApiError(error);
      if (normalized.statusCode === 409) {
        if (normalized.code === 'DUPLICATE_BOOKING') {
          throw new DuplicateBookingError(normalized.message);
        }
        throw new SlotTakenError(normalized.message);
      }
      throw normalized;
    }
  }
}

export const bookingsApiAdapter: BookingsPort = new BookingsApiAdapter();