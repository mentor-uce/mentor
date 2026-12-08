import type { DayPeriod, PriceFilter, ServiceSearchFilters } from '@/ports/servicesPort';

const MAX_PRICE_CENTS: Record<PriceFilter, number> = {
  FREE: 0,
  UP_TO_4: 400,
  UP_TO_8: 800,
};

/** Local hour ranges [from, to) for each period. Provisional: confirm with design. */
const PERIOD_HOURS: Record<DayPeriod, readonly [number, number]> = {
  MORNING: [6, 12],
  AFTERNOON: [12, 18],
  NIGHT: [18, 24],
};

/**
 * Converts a period of the given local day into a UTC ISO range.
 * `utcOffsetMinutes` is the user's offset from UTC (Ecuador = -300).
 * Note: the contract only offers one continuous availableFrom/availableTo range,
 * so a daily recurring period needs a concrete day (default: the next day).
 */
export function periodToUtcRange(
  period: DayPeriod,
  day: Date,
  utcOffsetMinutes: number,
): { availableFrom: string; availableTo: string } {
  const [fromHour, toHour] = PERIOD_HOURS[period];
  const base = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate());
  const toIso = (hour: number) =>
    new Date(base + hour * 3_600_000 - utcOffsetMinutes * 60_000)
      .toISOString()
      .replace('.000Z', 'Z');
  return { availableFrom: toIso(fromHour), availableTo: toIso(toHour) };
}

/** Builds the GET /services query string from the UI filter state. */
export function buildSearchParams(
  filters: ServiceSearchFilters,
  options: { day?: Date; utcOffsetMinutes?: number } = {},
): URLSearchParams {
  const params = new URLSearchParams();
  const q = filters.q?.trim();
  if (q) params.set('q', q);
  if (filters.subjectId) params.set('subjectId', filters.subjectId);
  if (filters.categoryId) params.set('categoryId', filters.categoryId);
  if (filters.modality) params.set('modality', filters.modality);
  if (filters.price) params.set('maxPriceCents', String(MAX_PRICE_CENTS[filters.price]));
  if (filters.minRating !== undefined) params.set('minRating', String(filters.minRating));
  if (filters.period) {
    const { availableFrom, availableTo } = periodToUtcRange(
      filters.period,
      options.day ?? new Date(),
      options.utcOffsetMinutes ?? -new Date().getTimezoneOffset(),
    );
    params.set('availableFrom', availableFrom);
    params.set('availableTo', availableTo);
  }
  if (filters.sort) params.set('sort', filters.sort);
  params.set('page', String(filters.page ?? 0));
  params.set('size', String(filters.size ?? 20));
  return params;
}

/** Formats backend cents as a Spanish display price ("$4,00"); 0 => "Gratis". Never computes amounts. */
export function formatPriceCents(cents: number): string {
  return cents === 0 ? 'Gratis' : `$${(cents / 100).toFixed(2).replace('.', ',')}`;
}

const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] as const;

/**
 * Formats `nextAvailableSlotAt` for the card: "Hoy · 16:00", "Mañana · 10:00" or "Jue · 09:00".
 * Uses the local time zone of the user; returns "Sin espacios" when the tutor has none.
 */
export function formatNextSlot(iso: string | null, now: Date = new Date()): string {
  if (!iso) return 'Sin espacios';
  const slot = new Date(iso);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dayDiff = Math.round((startOfDay(slot) - startOfDay(now)) / 86_400_000);
  const time = `${String(slot.getHours()).padStart(2, '0')}:${String(slot.getMinutes()).padStart(2, '0')}`;
  const day = dayDiff === 0 ? 'Hoy' : dayDiff === 1 ? 'Mañana' : WEEKDAYS[slot.getDay()];
  return `${day} · ${time}`;
}
