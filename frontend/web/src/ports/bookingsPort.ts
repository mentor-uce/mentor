import type { Page } from './servicesPort';

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'REJECTED';
export type BookingRole = 'STUDENT' | 'TUTOR';

export interface CreateBookingPayload {
  readonly serviceId: string;
  readonly slotId: string;
  readonly note?: string | null;
}

export interface ListMyBookingsParams {
  readonly role?: BookingRole;
  readonly status?: BookingStatus;
  readonly page?: number;
  readonly size?: number;
}

export interface CancelBookingPayload {
  readonly reason?: string;
}

export interface RejectBookingPayload {
  readonly reason?: string;
}

export interface BookingResponse {
  readonly id: string;
  readonly serviceId: string;
  readonly slotId: string;
  readonly studentKeycloakId: string;
  readonly tutorKeycloakId: string;
  /** Human-readable student name when supplied by the backend. */
  readonly studentName?: string | null;
  /** Human-readable tutor name when supplied by the backend or resolved from service metadata. */
  readonly tutorName?: string | null;
  /** Optional service title/subject when enriched by the backend or service lookup. */
  readonly serviceTitle?: string | null;
  readonly subject?: string | null;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly note: string | null;
  readonly agreedPriceCents: number;
  readonly paymentRequired: boolean;
  readonly status: BookingStatus;
  readonly allowedActions: readonly string[];
  readonly reasonCode?: string | null;
  readonly cancellationActor?: string | null;
  readonly createdAt: string;
  readonly updatedAt?: string;
}

export interface CreateBookingOptions {
  readonly idempotencyKey: string;
  readonly signal?: AbortSignal;
}

/** 409 SLOT_TAKEN: another student already confirmed this slot. */
export class SlotTakenError extends Error {
  constructor(message = 'This time slot was already booked by another student.') {
    super(message);
    this.name = 'SlotTakenError';
    Object.setPrototypeOf(this, SlotTakenError.prototype);
  }
}

/** 409 DUPLICATE_BOOKING: the current student already requested this slot. */
export class DuplicateBookingError extends Error {
  constructor(message = 'You already requested this time slot.') {
    super(message);
    this.name = 'DuplicateBookingError';
    Object.setPrototypeOf(this, DuplicateBookingError.prototype);
  }
}

/** 409 INVALID_BOOKING_TRANSITION: booking already changed status or has already started. */
export class InvalidBookingTransitionError extends Error {
  constructor(
    message = 'This booking request can no longer be modified because its state changed or the session already started.',
  ) {
    super(message);
    this.name = 'InvalidBookingTransitionError';
    Object.setPrototypeOf(this, InvalidBookingTransitionError.prototype);
  }
}

export interface BookingsPort {
  createBooking(
    payload: CreateBookingPayload,
    options: CreateBookingOptions,
  ): Promise<BookingResponse>;
  listMine(
    params?: ListMyBookingsParams,
    signal?: AbortSignal,
  ): Promise<Page<BookingResponse>>;
  cancelBooking(
    bookingId: string,
    payload?: CancelBookingPayload,
    signal?: AbortSignal,
  ): Promise<BookingResponse>;
  confirmBooking(
    bookingId: string,
    signal?: AbortSignal,
  ): Promise<BookingResponse>;
  rejectBooking(
    bookingId: string,
    payload?: RejectBookingPayload,
    signal?: AbortSignal,
  ): Promise<BookingResponse>;
}