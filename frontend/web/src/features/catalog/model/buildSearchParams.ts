import type { ServiceSearchFilters } from '@/ports/servicesPort';

/** Builds the GET /services query string from the UI filter state. */
export function buildSearchParams(filters: ServiceSearchFilters): URLSearchParams {
  const params = new URLSearchParams();
  const subject = filters.subject?.trim();
  if (subject) params.set('subject', subject);
  if (filters.modality) params.set('modality', filters.modality);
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

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Day label of a slot in the user's time zone: "Hoy", "Mañana" or "Jue 10/12". */
export function formatSlotDay(iso: string, now: Date = new Date()): string {
  const slot = new Date(iso);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dayDiff = Math.round((startOfDay(slot) - startOfDay(now)) / 86_400_000);
  if (dayDiff === 0) return 'Hoy';
  if (dayDiff === 1) return 'Mañana';
  const date = `${String(slot.getDate()).padStart(2, '0')}/${String(slot.getMonth() + 1).padStart(2, '0')}`;
  return `${WEEKDAYS[slot.getDay()]} ${date}`;
}

/** Time range of a slot in the user's time zone: "16:00 – 17:00". */
export function formatSlotRange(startsAtIso: string, endsAtIso: string): string {
  return `${hhmm(new Date(startsAtIso))} – ${hhmm(new Date(endsAtIso))}`;
}
