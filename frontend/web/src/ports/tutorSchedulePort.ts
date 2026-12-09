/**
 * Tutor-side schedule port: the "Mi horario" screen where the tutor adds and removes time slots
 * (MEN-108). The slot shape follows `ScheduleDto` of the F2/F3 contract; MEN-109 swaps the mock
 * adapter for the real schedules endpoints of MEN-106.
 */
export type TutorSlotStatus = 'AVAILABLE' | 'RESERVED';

export interface TutorSlot {
  readonly id: string;
  readonly serviceId: string;
  /** Display-only: the real API will join it from the service. */
  readonly serviceTitle: string;
  /** ISO-8601 instant. */
  readonly startsAt: string;
  readonly endsAt: string;
  readonly status: TutorSlotStatus;
}

export interface NewSlotValues {
  readonly serviceId: string;
  /** ISO-8601 instant. The end is `startsAt` plus the service duration. */
  readonly startsAt: string;
  readonly durationMinutes: number;
}

/** The new slot overlaps another slot of the tutor. */
export class SlotOverlapError extends Error {
  constructor() {
    super('The slot overlaps another slot');
    this.name = 'SlotOverlapError';
  }
}

/** A reserved slot cannot be removed. */
export class SlotReservedError extends Error {
  constructor(slotId: string) {
    super(`Slot ${slotId} is reserved`);
    this.name = 'SlotReservedError';
  }
}

export interface TutorSchedulePort {
  /** Slots whose start falls in `[from, to)`, ordered by `startsAt`. */
  list(from: Date, to: Date): Promise<TutorSlot[]>;
  /** Rejects with `SlotOverlapError` when it collides with another slot. */
  add(values: NewSlotValues): Promise<TutorSlot>;
  /** Rejects with `SlotReservedError` for a reserved slot. */
  remove(slotId: string): Promise<void>;
}
