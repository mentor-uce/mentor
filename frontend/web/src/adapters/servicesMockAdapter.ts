import { MOCK_SERVICES, MOCK_SUBJECTS, paginateMock } from '@/features/catalog/model/serviceMocks';
import type {
  Page,
  ServiceResponse,
  ServiceSearchFilters,
  ServicesPort,
  ServiceSubjectOption,
} from '@/ports';

const PERIOD_HOURS = { MORNING: [6, 12], AFTERNOON: [12, 18], NIGHT: [18, 24] } as const;
const MAX_PRICE_CENTS = { FREE: 0, UP_TO_4: 400, UP_TO_8: 800 } as const;

function applyFilters(items: ServiceResponse[], f: ServiceSearchFilters): ServiceResponse[] {
  const q = f.q?.trim().toLowerCase();
  return items.filter((s) => {
    if (q && !`${s.title} ${s.description} ${s.subject.name}`.toLowerCase().includes(q)) return false;
    if (f.subjectId && s.subject.id !== f.subjectId) return false;
    if (f.modality && s.modality !== f.modality) return false;
    if (f.price && s.sessionPriceCents > MAX_PRICE_CENTS[f.price]) return false;
    if (f.minRating !== undefined && (s.tutor.ratingAverage ?? 0) < f.minRating) return false;
    if (f.period) {
      if (!s.nextAvailableSlotAt) return false;
      const hour = new Date(s.nextAvailableSlotAt).getHours();
      const [from, to] = PERIOD_HOURS[f.period];
      if (hour < from || hour >= to) return false;
    }
    return true;
  });
}

function applySort(items: ServiceResponse[], sort?: string): ServiceResponse[] {
  const [field, dir = 'asc'] = (sort ?? 'createdAt,desc').split(',');
  const sign = dir === 'desc' ? -1 : 1;
  const value = (s: ServiceResponse): number | string => {
    if (field === 'ratingAverage') return s.tutor.ratingAverage ?? 0;
    if (field === 'sessionPriceCents') return s.sessionPriceCents;
    return s.createdAt;
  };
  return [...items].sort((a, b) => {
    const [x, y] = [value(a), value(b)];
    return (x < y ? -1 : x > y ? 1 : a.id.localeCompare(b.id)) * sign;
  });
}

/**
 * Mock `ServicesPort` implementation shaped exactly like the API contract.
 * Replaced by the real REST adapter in MEN-115.
 */
export class ServicesMockAdapter implements ServicesPort {
  constructor(
    private readonly items: ServiceResponse[] = MOCK_SERVICES,
    private readonly latencyMs = 0,
  ) {}

  async search(filters: ServiceSearchFilters): Promise<Page<ServiceResponse>> {
    if (this.latencyMs > 0) await new Promise((r) => setTimeout(r, this.latencyMs));
    const filtered = applySort(applyFilters(this.items, filters), filters.sort);
    return paginateMock(filtered, filters.page ?? 0, filters.size ?? 20);
  }

  async listSubjects(): Promise<ServiceSubjectOption[]> {
    return MOCK_SUBJECTS;
  }
}

export const servicesMockAdapter = new ServicesMockAdapter(MOCK_SERVICES, 250);
