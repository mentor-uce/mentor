import React, { useState } from 'react';
import type { PublicSettings, ServiceFormValues, ServiceModality } from '@/ports';
import { Button, CardContainer, FormField } from '@/shared/ui';
import {
  centsToPriceInput,
  EMPTY_FORM,
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
  toServiceFormValues,
  validateServiceForm,
} from '../model/validateServiceForm';
import type { ServiceFormErrors, ServiceFormState } from '../model/validateServiceForm';

export interface ServiceFormProps {
  /** Values of the service being edited; omit to create a new one. */
  readonly initial?: ServiceFormValues;
  readonly settings: PublicSettings;
  readonly isSaving?: boolean;
  readonly onSubmit: (values: ServiceFormValues) => void;
  readonly onCancel: () => void;
}

const MODALITIES: ReadonlyArray<{ value: ServiceModality; label: string }> = [
  { value: 'VIRTUAL', label: 'Online' },
  { value: 'IN_PERSON', label: 'Presencial' },
];

const textareaClass = (hasError: boolean) =>
  [
    'w-full rounded-input border bg-white px-4 py-2.5 font-sans text-sm text-noche placeholder:text-slate-400',
    'transition-colors duration-150 focus:outline-none focus:ring-2',
    hasError
      ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
      : 'border-mentor-border focus:border-indigo focus:ring-cielo/30',
  ].join(' ');

function toState(initial?: ServiceFormValues): ServiceFormState {
  if (!initial) return EMPTY_FORM;
  return {
    subject: initial.subject,
    title: initial.title,
    description: initial.description,
    modality: initial.modality,
    meetingPoint: initial.meetingPoint,
    durationMinutes: String(initial.durationMinutes),
    price: centsToPriceInput(initial.hourlyPriceCents),
  };
}

/** Create / edit service form (Figma "Editar servicio"), validated with the public settings. */
export const ServiceForm: React.FC<ServiceFormProps> = ({
  initial,
  settings,
  isSaving = false,
  onSubmit,
  onCancel,
}) => {
  const [form, setForm] = useState<ServiceFormState>(() => toState(initial));
  const [errors, setErrors] = useState<ServiceFormErrors>({});
  const freeOnly = !settings.paidBookingsEnabled;

  const set = <K extends keyof ServiceFormState>(key: K, value: ServiceFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const found = validateServiceForm(form, settings);
    setErrors(found);
    if (Object.keys(found).length === 0) onSubmit(toServiceFormValues(form));
  };

  return (
    <CardContainer variant="bordered" className="p-5">
      <form onSubmit={submit} noValidate className="space-y-4" aria-label="Formulario de servicio">
        <FormField
          label="Materia"
          value={form.subject}
          error={errors.subject}
          onChange={(e) => set('subject', e.target.value)}
          placeholder="Ej. Física II"
        />
        <FormField
          label="Título"
          value={form.title}
          error={errors.title}
          onChange={(e) => set('title', e.target.value)}
          placeholder="Ej. Física II · Mecánica"
        />

        <div className="space-y-1.5">
          <label
            htmlFor="service-description"
            className="block font-sans text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Descripción
          </label>
          <textarea
            id="service-description"
            rows={3}
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={errors.description ? 'service-description-error' : undefined}
            className={textareaClass(Boolean(errors.description))}
          />
          {errors.description && (
            <p id="service-description-error" role="alert" className="font-sans text-xs text-red-600">
              {errors.description}
            </p>
          )}
        </div>

        <fieldset className="space-y-2">
          <legend className="font-sans text-xs font-semibold uppercase tracking-wider text-slate-600">
            Modalidad
          </legend>
          <div className="flex gap-2">
            {MODALITIES.map((m) => (
              <button
                key={m.value}
                type="button"
                aria-pressed={form.modality === m.value}
                onClick={() => set('modality', m.value)}
                className={[
                  'rounded-full border px-3.5 py-1.5 font-sans text-xs font-semibold transition-colors',
                  'focus:outline-none focus-visible:ring-2 focus-visible:ring-cielo',
                  form.modality === m.value
                    ? 'border-indigo bg-indigo text-white'
                    : 'border-mentor-border bg-white text-noche hover:bg-hielo',
                ].join(' ')}
              >
                {m.label}
              </button>
            ))}
          </div>
        </fieldset>

        {form.modality === 'IN_PERSON' && (
          <FormField
            label="Punto de encuentro"
            value={form.meetingPoint}
            error={errors.meetingPoint}
            onChange={(e) => set('meetingPoint', e.target.value)}
            placeholder="Ej. Biblioteca, piso 2"
          />
        )}

        <FormField
          label="Duración (minutos)"
          type="number"
          inputMode="numeric"
          min={MIN_DURATION_MINUTES}
          max={MAX_DURATION_MINUTES}
          value={form.durationMinutes}
          error={errors.durationMinutes}
          onChange={(e) => set('durationMinutes', e.target.value)}
        />

        <FormField
          label="Precio por hora (opcional)"
          inputMode="decimal"
          value={form.price}
          error={errors.price}
          disabled={freeOnly}
          onChange={(e) => set('price', e.target.value)}
          placeholder="$ 0,00"
          helperText={
            freeOnly
              ? 'Por ahora solo se publican tutorías gratuitas.'
              : 'Sin precio, el servicio es gratuito.'
          }
        />

        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSaving}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" isLoading={isSaving}>
            Guardar cambios
          </Button>
        </div>
      </form>
    </CardContainer>
  );
};
