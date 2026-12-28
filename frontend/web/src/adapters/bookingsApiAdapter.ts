import {
  DuplicateBookingError,
  InvalidBookingTransitionError,
  SlotTakenError,
} from '@/ports';
import type {
  BookingResponse,
  BookingsPort,
  BookingStatus,
  CancelBookingPayload,
  CreateBookingOptions,
  CreateBookingPayload,
  ListMyBookingsParams,
  Page,
  RejectBookingPayload,
} from '@/ports';
import { buildApiRequestConfig, httpClient, normalizeApiError } from '@/services/api';

interface BookingApiDto {
  readonly id: string;
  readonly serviceId: string;
  readonly slotId: string;
  readonly studentKeycloakId: string;
  readonly tutorKeycloakId: string;
  readonly studentName?: string | null;
  readonly student?: { readonly id?: string; readonly fullName?: string | null } | null;
  readonly tutorName?: string | null;
  readonly tutor?: { readonly id?: string; readonly fullName?: string | null } | null;
  readonly serviceTitle?: string | null;
  readonly subject?: string | null;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly note: string | null;
  readonly agreedPriceCents: number;
  readonly paymentRequired: boolean;
  readonly status: BookingStatus;
  readonly allowedActions?: readonly string[];
  readonly reasonCode?: string | null;
  readonly cancellationActor?: string | null;
  readonly createdAt: string;
  readonly updatedAt?: string;
}

interface PageApiDto<T> {
  readonly content: readonly T[];
  readonly page?: number;
  readonly size?: number;
  readonly totalElements?: number;
  readonly totalPages?: number;
}

const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 100;

export function mapBooking(dto: BookingApiDto): BookingResponse {
  const resolvedStudentName = dto.studentName ?? dto.student?.fullName ?? null;
  const resolvedTutorName = dto.tutorName ?? dto.tutor?.fullName ?? null;
  return {
    id: dto.id,
    serviceId: dto.serviceId,
    slotId: dto.slotId,
    studentKeycloakId: dto.studentKeycloakId,
    tutorKeycloakId: dto.tutorKeycloakId,
    studentName: resolvedStudentName,
    tutorName: resolvedTutorName,
    serviceTitle: dto.serviceTitle ?? null,
    subject: dto.subject ?? null,
    startsAt: dto.startsAt,
    endsAt: dto.endsAt,
    note: dto.note ?? null,
    agreedPriceCents: dto.agreedPriceCents,
    paymentRequired: dto.paymentRequired,
    status: dto.status,
    allowedActions: dto.allowedActions ?? [],
    reasonCode: dto.reasonCode ?? null,
    cancellationActor: dto.cancellationActor ?? null,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
  };
}

/**
 * `BookingsPort` implementation over Contract 04.05 v9 (`2.3.1`):
 * - `POST /api/v1/bookings` with `Idempotency-Key`
 * - `GET /api/v1/bookings/mine` (`role`, optional `status`, `page`, `size <= 100`)
 * - `POST /api/v1/bookings/{id}/cancel` (optional `{ reason }`)
 * - `POST /api/v1/bookings/{id}/confirm`
 * - `POST /api/v1/bookings/{id}/reject` (optional `{ reason }`)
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

  async listMine(
    params: ListMyBookingsParams = {},
    signal?: AbortSignal,
  ): Promise<Page<BookingResponse>> {
    const role = params.role ?? 'STUDENT';
    const page = Math.max(0, params.page ?? 0);
    const size = Math.min(MAX_PAGE_SIZE, Math.max(1, params.size ?? DEFAULT_PAGE_SIZE));

    const response = await httpClient.get<PageApiDto<BookingApiDto>>('/bookings/mine', {
      params: {
        role,
        ...(params.status ? { status: params.status } : {}),
        page,
        size,
      },
      signal,
    });

    const content = (response.data?.content ?? []).map(mapBooking);
    const totalElements = response.data?.totalElements ?? content.length;
    const resolvedSize = response.data?.size ?? size;
    const totalPages =
      response.data?.totalPages ?? Math.max(1, Math.ceil(totalElements / resolvedSize));

    return {
      content,
      page: response.data?.page ?? page,
      size: resolvedSize,
      totalElements,
      totalPages,
    };
  }

  async cancelBooking(
    bookingId: string,
    payload?: CancelBookingPayload,
    signal?: AbortSignal,
  ): Promise<BookingResponse> {
    const trimmedReason = payload?.reason?.trim();
    const response = await httpClient.post<BookingApiDto>(
      `/bookings/${bookingId}/cancel`,
      trimmedReason ? { reason: trimmedReason } : {},
      { signal },
    );
    return mapBooking(response.data);
  }

  async confirmBooking(
    bookingId: string,
    signal?: AbortSignal,
  ): Promise<BookingResponse> {
    try {
      const response = await httpClient.post<BookingApiDto>(
        `/bookings/${bookingId}/confirm`,
        {},
        { signal },
      );
      return mapBooking(response.data);
    } catch (error) {
      const normalized = normalizeApiError(error);
      if (normalized.statusCode === 409) {
        if (normalized.code === 'INVALID_BOOKING_TRANSITION') {
          throw new InvalidBookingTransitionError(normalized.message);
        }
        throw new SlotTakenError(normalized.message);
      }
      throw normalized;
    }
  }

  async rejectBooking(
    bookingId: string,
    payload?: RejectBookingPayload,
    signal?: AbortSignal,
  ): Promise<BookingResponse> {
    try {
      const trimmedReason = payload?.reason?.trim();
      const response = await httpClient.post<BookingApiDto>(
        `/bookings/${bookingId}/reject`,
        trimmedReason ? { reason: trimmedReason } : {},
        { signal },
      );
      return mapBooking(response.data);
    } catch (error) {
      const normalized = normalizeApiError(error);
      if (normalized.statusCode === 409) {
        if (normalized.code === 'INVALID_BOOKING_TRANSITION') {
          throw new InvalidBookingTransitionError(normalized.message);
        }
        throw new SlotTakenError(normalized.message);
      }
      throw normalized;
    }
  }
}

export const bookingsApiAdapter: BookingsPort = new BookingsApiAdapter();