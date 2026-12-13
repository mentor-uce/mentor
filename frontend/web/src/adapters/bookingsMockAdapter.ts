import { DuplicateBookingError, SlotTakenError } from '@/ports';
import type {
  BookingResponse,
  BookingsPort,
  CreateBookingOptions,
  CreateBookingPayload,
} from '@/ports';

export class BookingsMockAdapter implements BookingsPort {
  private readonly requestedSlots = new Set<string>();
  private readonly takenSlots = new Set<string>();

  constructor(options?: { readonly takenSlotIds?: readonly string[] }) {
    for (const id of options?.takenSlotIds ?? []) {
      this.takenSlots.add(id);
    }
  }

  async createBooking(
    payload: CreateBookingPayload,
    _options: CreateBookingOptions,
  ): Promise<BookingResponse> {
    await new Promise((resolve) => setTimeout(resolve, 250));

    if (this.takenSlots.has(payload.slotId)) {
      throw new SlotTakenError();
    }
    if (this.requestedSlots.has(payload.slotId)) {
      throw new DuplicateBookingError();
    }

    this.requestedSlots.add(payload.slotId);
    const now = new Date();
    const endsAt = new Date(now.getTime() + 60 * 60 * 1000);

    return {
      id: `booking-${payload.slotId}`,
      serviceId: payload.serviceId,
      slotId: payload.slotId,
      studentKeycloakId: 'mock-student-keycloak-id',
      tutorKeycloakId: 'mock-tutor-keycloak-id',
      startsAt: now.toISOString(),
      endsAt: endsAt.toISOString(),
      note: payload.note ?? null,
      agreedPriceCents: 0,
      paymentRequired: false,
      status: 'PENDING',
      allowedActions: ['CANCEL'],
      createdAt: now.toISOString(),
    };
  }
}

export const bookingsMockAdapter: BookingsPort = new BookingsMockAdapter();