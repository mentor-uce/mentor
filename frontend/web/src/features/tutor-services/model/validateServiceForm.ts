import type { PublicSettings, ServiceFormValues, TutorServiceResponse } from '@/ports';

export const MIN_DURATION_MINUTES = 15;
export const MAX_DURATION_MINUTES = 180;
const MAX_TEXT = 160;
const MAX_MEETING_POINT = 255;

/** Form state: everything is text until it is validated and converted. */
export interface ServiceFormState {
  readonly subject: string;
  readonly title: string;
  readonly description: string;
  readonly modality: ServiceFormValues['modality'];
  readonly meetingPoint: string;
  readonly durationMinutes: string;
  /** Price in dollars as typed by the tutor ("3,50"); empty means free. */
  readonly price: string;
}

export type ServiceFormErrors = Partial<Record<keyof ServiceFormState, string>>;

export const EMPTY_FORM: ServiceFormState = {
  subject: '',
  title: '',
  description: '',
  modality: 'VIRTUAL',
  meetingPoint: '',
  durationMinutes: '60',
  price: '',
};

/** "3,50" / "3.5" / "$ 4" → 350 / 350 / 400 cents. `null` when empty, `NaN` when not a number. */
export function parsePriceToCents(input: string): number | null {
  const clean = input.replace(/[$\s]/g, '').replace(',', '.');
  if (clean === '') return null;
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return Number.NaN;
  return Math.round(Number(clean) * 100);
}

export function centsToPriceInput(cents: number | null): string {
  return cents === null || cents === 0 ? '' : (cents / 100).toFixed(2).replace('.', ',');
}

export function validateServiceForm(
  form: ServiceFormState,
  settings: PublicSettings,
): ServiceFormErrors {
  const errors: { -readonly [K in keyof ServiceFormState]?: string } = {};

  if (!form.subject.trim()) errors.subject = 'Escribe la materia.';
  else if (form.subject.trim().length > MAX_TEXT) errors.subject = `Máximo ${MAX_TEXT} caracteres.`;

  if (!form.title.trim()) errors.title = 'Escribe un título para la tutoría.';
  else if (form.title.trim().length > MAX_TEXT) errors.title = `Máximo ${MAX_TEXT} caracteres.`;

  if (!form.description.trim()) errors.description = 'Describe qué enseñarás.';

  if (form.modality === 'IN_PERSON') {
    if (!form.meetingPoint.trim()) {
      errors.meetingPoint = 'Indica el punto de encuentro para la tutoría presencial.';
    } else if (form.meetingPoint.trim().length > MAX_MEETING_POINT) {
      errors.meetingPoint = `Máximo ${MAX_MEETING_POINT} caracteres.`;
    }
  }

  const duration = Number(form.durationMinutes);
  if (
    form.durationMinutes.trim() === '' ||
    !Number.isInteger(duration) ||
    duration < MIN_DURATION_MINUTES ||
    duration > MAX_DURATION_MINUTES
  ) {
    errors.durationMinutes = `La duración debe estar entre ${MIN_DURATION_MINUTES} y ${MAX_DURATION_MINUTES} minutos.`;
  }

  const cents = parsePriceToCents(form.price);
  if (Number.isNaN(cents)) {
    errors.price = 'Usa un valor como 3,50.';
  } else if (cents !== null && cents > 0) {
    if (!settings.paidBookingsEnabled) {
      errors.price = 'Por ahora solo se publican tutorías gratuitas.';
    } else if (settings.maxHourlyPriceCents !== null && cents > settings.maxHourlyPriceCents) {
      errors.price = `El precio máximo por hora es $${(settings.maxHourlyPriceCents / 100)
        .toFixed(2)
        .replace('.', ',')}.`;
    }
  }

  return errors;
}

/** Converts a validated form into the request values (VIRTUAL never sends a meeting point). */
export function toServiceFormValues(form: ServiceFormState): ServiceFormValues {
  const cents = parsePriceToCents(form.price);
  return {
    subject: form.subject.trim(),
    title: form.title.trim(),
    description: form.description.trim(),
    modality: form.modality,
    meetingPoint: form.modality === 'IN_PERSON' ? form.meetingPoint.trim() : '',
    durationMinutes: Number(form.durationMinutes),
    hourlyPriceCents: cents === null || Number.isNaN(cents) ? null : cents,
  };
}

/** Form values of an existing service (a missing meeting point becomes an empty string). */
export function serviceToFormValues(service: TutorServiceResponse): ServiceFormValues {
  return {
    subject: service.subject,
    title: service.title,
    description: service.description,
    modality: service.modality,
    meetingPoint: service.meetingPoint ?? '',
    durationMinutes: service.durationMinutes,
    hourlyPriceCents: service.hourlyPriceCents,
  };
}
