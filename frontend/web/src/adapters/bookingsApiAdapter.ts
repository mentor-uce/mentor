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
  readonly scheduleId: string;
  readonly studentId: string;
  readonly tutorId: string;
  readonly status: BookingStatus;
  readonly createdAt: string;
}

function mapBooking(dto: BookingApiDto): BookingResponse {
  return {
    id: dto.id,
    serviceId: dto.serviceId,
    scheduleId: dto.scheduleId,
    studentId: dto.studentId,
    tutorId: dto.tutorId,
    status: dto.status,
    createdAt: dto.createdAt,
  };
}

/**
 * `BookingsPort` implementation over `POST /api/v1/bookings` (Contract 2.3.1).
 * Forwards the per-attempt `Idempotency-Key` header and translates 409 conflict
 * codes (`SLOT_TAKEN` and `DUPLICATE_BOOKING`) into domain errors.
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
          scheduleId: payload.scheduleId,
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