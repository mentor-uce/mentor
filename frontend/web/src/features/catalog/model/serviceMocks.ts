import type { Page, ServiceResponse, ServiceSubjectOption } from '@/ports/servicesPort';

/** Subject chips in the order shown by the Figma search frame (the real API sorts by name). */
export const MOCK_SUBJECTS: ServiceSubjectOption[] = [
  { id: 'subject-calculus', name: 'Calculus' },
  { id: 'subject-physics', name: 'Physics' },
  { id: 'subject-statistics', name: 'Statistics' },
  { id: 'subject-programming', name: 'Programming' },
  { id: 'subject-algebra', name: 'Algebra' },
];

const CATEGORY: Record<string, string> = {
  'subject-calculus': 'Mathematics',
  'subject-physics': 'Sciences',
  'subject-statistics': 'Mathematics',
  'subject-programming': 'Computing',
  'subject-algebra': 'Mathematics',
};

interface MockRow {
  readonly n: number;
  readonly first: string;
  readonly last: string;
  readonly rating: number;
  readonly count: number;
  readonly subjectId: string;
  readonly title: string;
  readonly modality: 'VIRTUAL' | 'PRESENCIAL';
  readonly dayOffset: number;
  readonly hour: number;
  readonly hourlyCents: number | null;
}

/** Tutors and services shown in the Figma frame. */
const ROWS: MockRow[] = [
  { n: 1, first: 'Ana', last: 'Morales', rating: 4.9, count: 32, subjectId: 'subject-calculus', title: 'Calculus I · Derivatives', modality: 'VIRTUAL', dayOffset: 0, hour: 16, hourlyCents: 400 },
  { n: 2, first: 'Luis', last: 'Paredes', rating: 4.8, count: 41, subjectId: 'subject-physics', title: 'Physics II · Mechanics', modality: 'VIRTUAL', dayOffset: 0, hour: 18, hourlyCents: 350 },
  { n: 3, first: 'María', last: 'Cevallos', rating: 4.9, count: 28, subjectId: 'subject-statistics', title: 'Statistics · R and SPSS', modality: 'PRESENCIAL', dayOffset: 1, hour: 10, hourlyCents: 400 },
  { n: 4, first: 'Jorge', last: 'Ríos', rating: 5.0, count: 17, subjectId: 'subject-programming', title: 'Programming · Python', modality: 'VIRTUAL', dayOffset: 1, hour: 15, hourlyCents: null },
  { n: 5, first: 'Karla', last: 'Núñez', rating: 4.6, count: 22, subjectId: 'subject-algebra', title: 'Linear algebra', modality: 'PRESENCIAL', dayOffset: 3, hour: 9, hourlyCents: 300 },
  { n: 6, first: 'Diego', last: 'Cando', rating: 4.5, count: 19, subjectId: 'subject-calculus', title: 'Calculus II · Integrals', modality: 'VIRTUAL', dayOffset: 3, hour: 14, hourlyCents: 450 },
];

/**
 * Builds mock services shaped exactly like `ServiceResponseDto` (contract v2.1),
 * with next-available slots relative to `now` so "Today"/"Tomorrow" stay meaningful.
 * Replaced by the real API in MEN-115.
 */
export function buildMockServices(now: Date = new Date()): ServiceResponse[] {
  return ROWS.map((r) => {
    const slot = new Date(now.getFullYear(), now.getMonth(), now.getDate() + r.dayOffset, r.hour, 0, 0);
    const subject = MOCK_SUBJECTS.find((s) => s.id === r.subjectId)!;
    return {
      id: `00000000-0000-4000-8000-0000000002${String(r.n).padStart(2, '0')}`,
      title: r.title,
      description: `Tutoring in ${r.title}`,
      subject: { id: subject.id, name: subject.name, categoryName: CATEGORY[subject.id] },
      modality: r.modality,
      meetingPoint: null,
      durationMinutes: 60,
      hourlyPriceCents: r.hourlyCents,
      sessionPriceCents: r.hourlyCents ?? 0,
      status: 'ACTIVE',
      moderationStatus: 'APPROVED',
      tutor: {
        id: `00000000-0000-4000-8000-0000000001${String(r.n).padStart(2, '0')}`,
        firstName: r.first,
        lastName: r.last,
        avatarUrl: null,
        ratingAverage: r.rating,
        ratingCount: r.count,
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
