import type { TutorSlot } from '@/ports';

const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const pad = (n: number): string => String(n).padStart(2, '0');

/** Monday 00:00 (local time) of the week containing `date`. */
export function startOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** "Semana del 16 al 22 de noviembre" (months are named when the week spans two). */
export function formatWeekLabel(weekStart: Date): string {
  const end = addDays(weekStart, 6);
  const sameMonth = weekStart.getMonth() === end.getMonth();
  const startText = sameMonth
    ? `${weekStart.getDate()}`
    : `${weekStart.getDate()} de ${MONTHS[weekStart.getMonth()]}`;
  return `Semana del ${startText} al ${end.getDate()} de ${MONTHS[end.getMonth()]}`;
}

/** "Lun 16". */
export function formatDayLabel(date: Date): string {
  return `${DAYS[date.getDay()]} ${date.getDate()}`;
}

/** "08:00" in local time. */
export function formatTime(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Value for `<input type="date">`. */
export function toDateInput(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export interface DaySlots {
  readonly date: Date;
  readonly slots: TutorSlot[];
}

/** Seven days from `weekStart`, each with its slots ordered by start time. */
export function groupByDay(weekStart: Date, slots: readonly TutorSlot[]): DaySlots[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekStart, i);
    const key = toDateInput(date);
    return {
      date,
      slots: slots
        .filter((s) => toDateInput(new Date(s.startsAt)) === key)
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    };
  });
}

export interface NewSlotForm {
  readonly serviceId: string;
  readonly date: string;
  readonly time: string;
}

export type NewSlotErrors = Partial<Record<keyof NewSlotForm, string>>;

/** Local date + time of the form as an `Date`, or `null` when either is missing or invalid. */
export function parseSlotStart(form: Pick<NewSlotForm, 'date' | 'time'>): Date | null {
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(form.date);
  const time = /^(\d{2}):(\d{2})$/.exec(form.time);
  if (!date || !time) return null;
  return new Date(+date[1], +date[2] - 1, +date[3], +time[1], +time[2]);
}

export function validateNewSlot(form: NewSlotForm, now: Date): NewSlotErrors {
  const errors: { -readonly [K in keyof NewSlotForm]?: string } = {};
  if (!form.serviceId) errors.serviceId = 'Elige el servicio.';
  if (!form.date) errors.date = 'Elige la fecha.';
  if (!form.time) errors.time = 'Elige la hora.';
  const start = parseSlotStart(form);
  if (start && start.getTime() <= now.getTime()) {
    errors.date = 'Elige una fecha y hora futuras.';
  }
  return errors;
}
