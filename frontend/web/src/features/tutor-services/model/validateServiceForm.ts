import type { PublicSettings, ServiceFormValues, TutorServiceResponse } from '@/ports';

export const MIN_DURATION_MINUTES = 15;
export const MAX_DURATION_MINUTES = 180;
// Limits mirror the backend validation (TutorService) so the form never lets through a 400.
export const TITLE_LIMITS = { min: 5, max: 80 } as const;
export const SUBJECT_LIMITS = { min: 2, max: 120 } as const;
export const DESCRIPTION_LIMITS = { min: 20, max: 1000 } as const;
export const MAX_MEETING_POINT = 300;

function checkLength(
  value: string,
  limits: { readonly min: number; readonly max: number },
  empty: string,
): string | undefined {
  const length = value.trim().length;
  if (length === 0) return empty;
  if (length < limits.min) return `Escribe al menos ${limits.min} caracteres.`;
  if (length > limits.max) return `Máximo ${limits.max} caracteres.`;
  return undefined;
}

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

  const subjectError = checkLength(form.subject, SUBJECT_LIMITS, 'Escribe la materia.');
  if (subjectError) errors.subject = subjectError;

  const titleError = checkLength(form.title, TITLE_LIMITS, 'Escribe un título para la tutoría.');
  if (titleError) errors.title = titleError;

  const descriptionError = checkLength(
    form.description,
    DESCRIPTION_LIMITS,
    'Describe qué enseñarás.',
  );
  if (descriptionError) errors.description = descriptionError;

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
