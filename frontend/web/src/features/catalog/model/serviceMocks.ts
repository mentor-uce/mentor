import type { Page, ScheduleResponse, ServiceModality, ServiceResponse } from '@/ports/servicesPort';

interface MockRow {
  readonly n: number;
  readonly first: string;
  readonly last: string;
  readonly subject: string;
  readonly title: string;
  readonly modality: ServiceModality;
  readonly dayOffset: number;
  readonly hour: number;
  readonly hourlyCents: number | null;
}

/** Tutors and services based on the Figma frame. */
const ROWS: MockRow[] = [
  { n: 1, first: 'Ana', last: 'Morales', subject: 'Calculus', title: 'Calculus I · Derivatives', modality: 'VIRTUAL', dayOffset: 0, hour: 16, hourlyCents: 400 },
  { n: 2, first: 'Luis', last: 'Paredes', subject: 'Physics', title: 'Physics II · Mechanics', modality: 'VIRTUAL', dayOffset: 0, hour: 18, hourlyCents: 350 },
  { n: 3, first: 'María', last: 'Cevallos', subject: 'Statistics', title: 'Statistics · R and SPSS', modality: 'IN_PERSON', dayOffset: 1, hour: 10, hourlyCents: 400 },
  { n: 4, first: 'Jorge', last: 'Ríos', subject: 'Programming', title: 'Programming · Python', modality: 'VIRTUAL', dayOffset: 1, hour: 15, hourlyCents: null },
  { n: 5, first: 'Karla', last: 'Núñez', subject: 'Algebra', title: 'Linear algebra', modality: 'IN_PERSON', dayOffset: 3, hour: 9, hourlyCents: 300 },
  { n: 6, first: 'Diego', last: 'Cando', subject: 'Calculus', title: 'Calculus II · Integrals', modality: 'VIRTUAL', dayOffset: 3, hour: 14, hourlyCents: 450 },
];

/**
 * Builds mock services shaped exactly like `ServiceDto` (F2/F3 contract),
 * with next-available slots relative to `now` so "Hoy"/"Mañana" stay meaningful.
 * Replaced by the real API in MEN-115.
 */
export function buildMockServices(now: Date = new Date()): ServiceResponse[] {
  return ROWS.map((r) => {
    const slot = new Date(now.getFullYear(), now.getMonth(), now.getDate() + r.dayOffset, r.hour, 0, 0);
    return {
      id: `00000000-0000-4000-8000-0000000002${String(r.n).padStart(2, '0')}`,
      subject: r.subject,
      title: r.title,
      description: `Tutoring in ${r.title}`,
      modality: r.modality,
      meetingPoint: null,
      durationMinutes: 60,
      hourlyPriceCents: r.hourlyCents,
      sessionPriceCents: r.hourlyCents ?? 0,
      currency: 'USD',
      tutor: {
        id: `00000000-0000-4000-8000-0000000001${String(r.n).padStart(2, '0')}`,
        fullName: `${r.first} ${r.last}`,
      },
      nextAvailableSlotAt: slot.toISOString(),
      createdAt: `2026-12-0${r.n}T10:00:00Z`,
    };
  });
}

export const MOCK_SERVICES: ServiceResponse[] = buildMockServices();

/** Simple client-side pagination matching the contract's Page shape (0-indexed). */
export function paginateMock(items: ServiceResponse[], page: number, size: number): Page<ServiceResponse> {
  const start = page * size;
  return {
    content: items.slice(start, start + size),
    page,
    size,
    totalElements: items.length,
    totalPages: Math.max(1, Math.ceil(items.length / size)),
  };
}

/**
 * Builds the future slots of a mock service, shaped like `ScheduleDto` (D8: each slot lasts the
 * service duration). Slots start on the service's `nextAvailableSlotAt` and then every other day;
 * the second slot is `RESERVED` so the detail page can show both states.
 */
export function buildMockSchedules(service: ServiceResponse): ScheduleResponse[] {
  if (!service.nextAvailableSlotAt) return [];
  const first = new Date(service.nextAvailableSlotAt).getTime();
  return [0, 1, 2, 3].map((i) => {
    const startsAt = new Date(first + i * 2 * 86_400_000);
    const endsAt = new Date(startsAt.getTime() + service.durationMinutes * 60_000);
    return {
      id: `${service.id.slice(0, -2)}${String(i + 1).padStart(2, '0')}`,
      serviceId: service.id,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      status: i === 1 ? 'RESERVED' : 'AVAILABLE',
    };
  });
}
