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

    if (this.takenSlots.has(payload.scheduleId)) {
      throw new SlotTakenError();
    }
    if (this.requestedSlots.has(payload.scheduleId)) {
      throw new DuplicateBookingError();
    }

    this.requestedSlots.add(payload.scheduleId);
    return {
      id: `booking-${payload.scheduleId}`,
      serviceId: payload.serviceId,
      scheduleId: payload.scheduleId,
      studentId: 'mock-student-id',
      tutorId: 'mock-tutor-id',
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };
  }
}

export const bookingsMockAdapter: BookingsPort = new BookingsMockAdapter();