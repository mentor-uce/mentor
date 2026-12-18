export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'REJECTED';

export interface CreateBookingPayload {
  readonly serviceId: string;
  readonly slotId: string;
  readonly note?: string | null;
}

export interface BookingResponse {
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
  readonly allowedActions: readonly string[];
  readonly createdAt: string;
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

export interface BookingsPort {
  createBooking(
    payload: CreateBookingPayload,
    options: CreateBookingOptions,
  ): Promise<BookingResponse>;
}