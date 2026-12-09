import { ServiceNotFoundError } from '@/ports';
import type {
  PublicSettings,
  PublicSettingsPort,
  ServiceFormValues,
  TutorServiceResponse,
  TutorServicesPort,
} from '@/ports';

const TUTOR = { id: '00000000-0000-4000-8000-000000000199', fullName: 'Sarith Mijal' };

function seed(
  n: number,
  title: string,
  subject: string,
  hourlyPriceCents: number | null,
  freeSlotCount: number,
  active: boolean,
): TutorServiceResponse {
  return {
    id: `00000000-0000-4000-8000-0000000003${String(n).padStart(2, '0')}`,
    subject,
    title,
    description: `Tutoring in ${title}`,
    modality: 'VIRTUAL',
    meetingPoint: null,
    durationMinutes: 60,
    hourlyPriceCents,
    sessionPriceCents: hourlyPriceCents ?? 0,
    currency: 'USD',
    tutor: TUTOR,
    nextAvailableSlotAt: null,
    createdAt: `2026-12-0${n}T10:00:00Z`,
    active,
    freeSlotCount,
  };
}

/** The tutor's services shown in the Figma "Mis servicios" frame. */
export function buildMockTutorServices(): TutorServiceResponse[] {
  return [
    seed(1, 'Física II · Mecánica', 'Physics', 350, 6, true),
    seed(2, 'Cálculo I · Derivadas', 'Calculus', 400, 4, true),
    seed(3, 'Álgebra lineal', 'Algebra', null, 3, true),
    seed(4, 'Estadística · R y SPSS', 'Statistics', 400, 2, true),
    seed(5, 'Programación · Python', 'Programming', null, 0, false),
  ];
}

/**
 * In-memory `TutorServicesPort` for development and tests. Mirrors what the backend will do
 * (price → session price, `IN_PERSON` keeps its meeting point). Replaced in MEN-102.
 */
export class TutorServicesMockAdapter implements TutorServicesPort {
  private items: TutorServiceResponse[];
  private nextId = 100;

  constructor(
    items: TutorServiceResponse[] = buildMockTutorServices(),
    private readonly latencyMs = 0,
  ) {
    this.items = items;
  }

  private async wait(): Promise<void> {
    if (this.latencyMs > 0) await new Promise((r) => setTimeout(r, this.latencyMs));
  }

  private find(serviceId: string): TutorServiceResponse {
    const found = this.items.find((s) => s.id === serviceId);
    if (!found) throw new ServiceNotFoundError(serviceId);
    return found;
  }

  private replace(next: TutorServiceResponse): TutorServiceResponse {
    this.items = this.items.map((s) => (s.id === next.id ? next : s));
    return next;
  }

  private static fromValues(values: ServiceFormValues) {
    return {
      subject: values.subject,
      title: values.title,
      description: values.description,
      modality: values.modality,
      meetingPoint: values.modality === 'IN_PERSON' ? values.meetingPoint : null,
      durationMinutes: values.durationMinutes,
      hourlyPriceCents: values.hourlyPriceCents,
      sessionPriceCents: Math.round(((values.hourlyPriceCents ?? 0) * values.durationMinutes) / 60),
    };
  }

  async listMine(): Promise<TutorServiceResponse[]> {
    await this.wait();
    return [...this.items];
  }

  async getMine(serviceId: string): Promise<TutorServiceResponse> {
    await this.wait();
    return this.find(serviceId);
  }

  async create(values: ServiceFormValues): Promise<TutorServiceResponse> {
    await this.wait();
    const created: TutorServiceResponse = {
      id: `00000000-0000-4000-8000-0000000004${String(this.nextId++).padStart(3, '0')}`,
      ...TutorServicesMockAdapter.fromValues(values),
      currency: 'USD',
      tutor: TUTOR,
      nextAvailableSlotAt: null,
      createdAt: new Date().toISOString(),
      active: true,
      freeSlotCount: 0,
    };
    this.items = [created, ...this.items];
    return created;
  }

  async update(serviceId: string, values: ServiceFormValues): Promise<TutorServiceResponse> {
    await this.wait();
    return this.replace({ ...this.find(serviceId), ...TutorServicesMockAdapter.fromValues(values) });
  }

  async setActive(serviceId: string, active: boolean): Promise<TutorServiceResponse> {
    await this.wait();
    return this.replace({ ...this.find(serviceId), active });
  }
}

export const tutorServicesMockAdapter = new TutorServicesMockAdapter(
  buildMockTutorServices(),
  250,
);

/** Mirrors today's backend: only free services (`paidBookingsEnabled` false, max price 0). */
export class PublicSettingsMockAdapter implements PublicSettingsPort {
  constructor(
    private readonly settings: PublicSettings = { maxHourlyPriceCents: 0, paidBookingsEnabled: false },
  ) {}

  async getPublic(): Promise<PublicSettings> {
    return this.settings;
  }
}

export const publicSettingsMockAdapter = new PublicSettingsMockAdapter();
