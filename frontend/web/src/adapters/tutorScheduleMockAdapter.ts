import { SlotOverlapError, SlotReservedError } from '@/ports';
import type { NewSlotValues, TutorSchedulePort, TutorSlot } from '@/ports';
import { buildMockTutorServices } from './tutorServicesMockAdapter';


function slotAt(
  weekStart: Date,
  day: number,
  hour: number,
  n: number,
  status: TutorSlot['status'],
  service: { id: string; title: string },
  minutes = 60,
): TutorSlot {
  const start = new Date(weekStart);
  start.setDate(start.getDate() + day);
  start.setHours(hour, 0, 0, 0);
  return {
    id: `00000000-0000-4000-8000-0000000004${String(n).padStart(2, '0')}`,
    serviceId: service.id,
    serviceTitle: service.title,
    startsAt: start.toISOString(),
    endsAt: new Date(start.getTime() + minutes * 60_000).toISOString(),
    status,
  };
}

/** Sample week for the tutor's first two mock services, relative to `weekStart` (a Monday). */
export function buildMockSlots(weekStart: Date): TutorSlot[] {
  const [physics, calculus] = buildMockTutorServices();
  return [
    slotAt(weekStart, 0, 8, 1, 'AVAILABLE', physics),
    slotAt(weekStart, 0, 10, 2, 'AVAILABLE', physics),
    slotAt(weekStart, 0, 14, 3, 'RESERVED', calculus),
    slotAt(weekStart, 1, 16, 4, 'AVAILABLE', calculus),
    slotAt(weekStart, 2, 10, 5, 'RESERVED', physics),
    slotAt(weekStart, 3, 8, 6, 'AVAILABLE', physics),
    slotAt(weekStart, 4, 12, 7, 'AVAILABLE', calculus),
  ];
}

/** In-memory schedule adapter used until the real endpoints of MEN-106 are wired (MEN-109). */
export class TutorScheduleMockAdapter implements TutorSchedulePort {
  private slots: TutorSlot[];
  private nextId = 100;
  private readonly titles: ReadonlyMap<string, string>;

  constructor(
    initial: TutorSlot[] = [],
    private readonly latencyMs = 0,
  ) {
    this.slots = [...initial];
    this.titles = new Map(buildMockTutorServices().map((s) => [s.id, s.title]));
  }

  private delay<T>(value: () => T): Promise<T> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        try {
          resolve(value());
        } catch (error) {
          reject(error);
        }
      }, this.latencyMs);
    });
  }

  list(from: Date, to: Date): Promise<TutorSlot[]> {
    return this.delay(() =>
      this.slots
        .filter((s) => new Date(s.startsAt) >= from && new Date(s.startsAt) < to)
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    );
  }

  add(values: NewSlotValues): Promise<TutorSlot> {
    return this.delay(() => {
      const start = new Date(values.startsAt).getTime();
      const end = start + values.durationMinutes * 60_000;
      if (this.slots.some((s) => start < Date.parse(s.endsAt) && end > Date.parse(s.startsAt))) {
        throw new SlotOverlapError();
      }
      const slot: TutorSlot = {
        id: `00000000-0000-4000-8000-0000000004${this.nextId++}`,
        serviceId: values.serviceId,
        serviceTitle: this.titles.get(values.serviceId) ?? 'Servicio',
        startsAt: new Date(start).toISOString(),
        endsAt: new Date(end).toISOString(),
        status: 'AVAILABLE',
      };
      this.slots = [...this.slots, slot];
      return slot;
    });
  }

  remove(slotId: string): Promise<void> {
    return this.delay(() => {
      const slot = this.slots.find((s) => s.id === slotId);
      if (!slot) return;
      if (slot.status === 'RESERVED') throw new SlotReservedError(slotId);
      this.slots = this.slots.filter((s) => s.id !== slotId);
    });
  }
}

const currentWeekStart = (): Date => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
};

export const tutorScheduleMockAdapter = new TutorScheduleMockAdapter(
  buildMockSlots(currentWeekStart()),
  250,
);

