import {
  buildMockSchedules,
  MOCK_SERVICES,
  paginateMock,
} from '@/features/catalog/model/serviceMocks';
import { ServiceNotFoundError } from '@/ports';
import type {
  Page,
  ScheduleResponse,
  ServiceDetailPort,
  ServiceResponse,
  ServiceSearchFilters,
  ServicesPort,
} from '@/ports';

function applyFilters(items: ServiceResponse[], f: ServiceSearchFilters): ServiceResponse[] {
  const subject = f.subject?.trim().toLowerCase();
  return items.filter((s) => {
    if (subject && !s.subject.toLowerCase().includes(subject)) return false;
    if (f.modality && s.modality !== f.modality) return false;
    return true;
  });
}

function applySort(items: ServiceResponse[], sort?: string): ServiceResponse[] {
  const [field, dir = 'asc'] = (sort ?? 'createdAt,desc').split(',');
  const sign = dir === 'desc' ? -1 : 1;
  const value = (s: ServiceResponse): number | string => {
    if (field === 'title') return s.title;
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
 * The real REST adapter (MEN-115) is the default in the app; this one stays for Storybook and tests.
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
}

export const servicesMockAdapter = new ServicesMockAdapter(MOCK_SERVICES, 250);

/**
 * Mock `ServiceDetailPort` shaped exactly like the API contract (404 for unknown ids,
 * empty page for services without slots). The real REST adapter (MEN-115) is the default in the app; this one stays for Storybook and tests.
 */
export class ServiceDetailMockAdapter implements ServiceDetailPort {
  constructor(
    private readonly items: ServiceResponse[] = MOCK_SERVICES,
    private readonly latencyMs = 0,
  ) {}

  private async find(serviceId: string): Promise<ServiceResponse> {
    if (this.latencyMs > 0) await new Promise((r) => setTimeout(r, this.latencyMs));
    const service = this.items.find((s) => s.id === serviceId);
    if (!service) throw new ServiceNotFoundError(serviceId);
    return service;
  }

  async getById(serviceId: string): Promise<ServiceResponse> {
    return this.find(serviceId);
  }

  async listSchedules(serviceId: string): Promise<Page<ScheduleResponse>> {
    const content = buildMockSchedules(await this.find(serviceId));
    return { content, page: 0, size: content.length, totalElements: content.length, totalPages: 1 };
  }
}

export const serviceDetailMockAdapter = new ServiceDetailMockAdapter(MOCK_SERVICES, 250);
