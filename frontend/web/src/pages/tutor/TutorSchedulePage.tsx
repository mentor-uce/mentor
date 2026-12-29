import React, { useMemo, useState } from 'react';
import {
  useAddSlotMutation,
  useRemoveSlotMutation,
  useWeekSlotsQuery,
} from '@/features/tutor-schedule/hooks/useTutorSchedule';
import {
  addDays,
  formatDayLabel,
  formatTime,
  formatWeekLabel,
  groupByDay,
  parseSlotStart,
  startOfWeek,
  toDateInput,
  validateNewSlot,
} from '@/features/tutor-schedule/model/scheduleWeek';
import type { NewSlotErrors, NewSlotForm } from '@/features/tutor-schedule/model/scheduleWeek';
import { useMyServicesQuery } from '@/features/tutor-services/hooks/useTutorServices';
import { SlotOverlapError } from '@/ports';
import type { TutorSchedulePort, TutorServicesPort } from '@/ports';
import { AlertBanner, Badge, Button, CardContainer, FormField, Spinner } from '@/shared/ui';

export const TUTOR_SCHEDULE_PATH = '/tutor/schedule';

export interface TutorSchedulePageProps {
  /** Overrides the schedule data source (tests, Storybook). Defaults to the real API adapter. */
  readonly port?: TutorSchedulePort;
  /** Overrides the services used by the "add slot" form. */
  readonly servicesPort?: TutorServicesPort;
  /** Current instant; injectable so tests and stories are deterministic. */
  readonly now?: Date;
}

const EMPTY_FORM: NewSlotForm = { serviceId: '', date: '', time: '' };

/** "Mi horario" (Figma "Horarios"): the tutor's week with free and reserved slots. */
export const TutorSchedulePage: React.FC<TutorSchedulePageProps> = ({
  port,
  servicesPort,
  now,
}) => {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(now ?? new Date()));
  const [form, setForm] = useState<NewSlotForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<NewSlotErrors>({});
  const slotsQuery = useWeekSlotsQuery(weekStart, port);
  const servicesQuery = useMyServicesQuery(servicesPort);
  const add = useAddSlotMutation(port);
  const remove = useRemoveSlotMutation(port);

  const days = useMemo(() => groupByDay(weekStart, slotsQuery.data ?? []), [weekStart, slotsQuery.data]);
  const services = servicesQuery.data ?? [];
  const hasSlots = (slotsQuery.data ?? []).length > 0;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const found = validateNewSlot(form, now ?? new Date());
    setErrors(found);
    const start = parseSlotStart(form);
    const service = services.find((s) => s.id === form.serviceId);
    if (Object.keys(found).length > 0 || !start || !service) return;
    add.mutate(
      {
        serviceId: service.id,
        startsAt: start.toISOString(),
        durationMinutes: service.durationMinutes,
      },
      {
        onSuccess: () => {
          setForm(EMPTY_FORM);
          setWeekStart(startOfWeek(start));
        },
      },
    );
  };

  const update = (patch: Partial<NewSlotForm>) => setForm((f) => ({ ...f, ...patch }));

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 px-4 py-6">
      <header>
        <h1 className="font-heading text-2xl font-bold text-noche">Mi horario</h1>
        <p className="font-sans text-sm text-slate-600">
          Define los espacios en que atiendes. Un espacio reservado deja de aparecer como libre.
        </p>
      </header>

      <CardContainer variant="bordered" className="space-y-3 p-4">
        <form aria-label="Agregar horario" onSubmit={handleSubmit} noValidate className="space-y-3">
          <h2 className="font-heading text-base font-bold text-noche">Agregar horario</h2>
          <div className="space-y-1.5">
            <label htmlFor="slot-service" className="font-sans text-sm font-semibold text-noche">
              Servicio
            </label>
            <select
              id="slot-service"
              value={form.serviceId}
              onChange={(e) => update({ serviceId: e.target.value })}
              aria-invalid={errors.serviceId ? true : undefined}
              className="w-full rounded-lg border border-mentor-border bg-white px-3 py-2 font-sans text-sm text-noche"
            >
              <option value="">Elige un servicio</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({s.durationMinutes} min)
                </option>
              ))}
            </select>
            {errors.serviceId && (
              <p role="alert" className="font-sans text-xs text-red-600">
                {errors.serviceId}
              </p>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 mobile-sm:grid-cols-2">
            <FormField
              label="Fecha"
              type="date"
              value={form.date}
              error={errors.date}
              min={toDateInput(now ?? new Date())}
              onChange={(e) => update({ date: e.target.value })}
            />
            <FormField
              label="Hora"
              type="time"
              value={form.time}
              error={errors.time}
              onChange={(e) => update({ time: e.target.value })}
            />
          </div>
          {add.isError && (
            <AlertBanner
              variant="error"
              message={
                add.error instanceof SlotOverlapError
                  ? 'Ese horario se cruza con otro espacio. Elige otra hora.'
                  : 'No se pudo agregar el horario. Inténtalo de nuevo.'
              }
            />
          )}
          <Button type="submit" variant="primary" isLoading={add.isPending}>
            Agregar horario
          </Button>
        </form>
      </CardContainer>

      <CardContainer variant="bordered" className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-bold text-noche">
            {formatWeekLabel(weekStart)}
          </h2>
          <div className="flex gap-1">
            <Button
              size="sm"
              variant="outline"
              aria-label="Semana anterior"
              onClick={() => setWeekStart(addDays(weekStart, -7))}
            >
              ‹
            </Button>
            <Button
              size="sm"
              variant="outline"
              aria-label="Semana siguiente"
              onClick={() => setWeekStart(addDays(weekStart, 7))}
            >
              ›
            </Button>
          </div>
        </div>
        <div className="flex gap-2" aria-label="Leyenda">
          <Badge variant="confirmed">Libre</Badge>
          <Badge variant="info">Reservado</Badge>
        </div>

        {remove.isError && (
          <AlertBanner variant="error" message="No se pudo quitar el horario. Inténtalo de nuevo." />
        )}

        {slotsQuery.isLoading ? (
          <div className="flex justify-center py-8" role="status">
            <Spinner />
            <span className="sr-only">Cargando tu horario</span>
          </div>
        ) : slotsQuery.isError ? (
          <AlertBanner
            variant="error"
            title="No se pudo cargar tu horario"
            message="Revisa tu conexión e inténtalo de nuevo."
            action={
              <Button size="sm" variant="outline" onClick={() => void slotsQuery.refetch()}>
                Reintentar
              </Button>
            }
          />
        ) : !hasSlots ? (
          <p className="py-4 text-center font-sans text-sm text-slate-600">
            No tienes horarios esta semana. Agrega el primero arriba.
          </p>
        ) : (
          <ul className="space-y-3">
            {days
              .filter((d) => d.slots.length > 0)
              .map((day) => (
                <li key={day.date.toISOString()}>
                  <h3 className="font-heading text-sm font-bold text-noche">
                    {formatDayLabel(day.date)}
                  </h3>
                  <ul className="mt-1 space-y-2">
                    {day.slots.map((slot) => {
                      const range = `${formatTime(slot.startsAt)} – ${formatTime(slot.endsAt)}`;
                      return (
                        <li
                          key={slot.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-mentor-border px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="font-sans text-sm font-semibold text-noche">{range}</p>
                            <p className="truncate font-sans text-xs text-slate-600">
                              {slot.serviceTitle}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant={slot.status === 'AVAILABLE' ? 'confirmed' : 'info'}>
                              {slot.status === 'AVAILABLE' ? 'Libre' : 'Reservado'}
                            </Badge>
                            {slot.status === 'AVAILABLE' && (
                              <Button
                                size="sm"
                                variant="outline"
                                aria-label={`Quitar horario ${formatDayLabel(day.date)} ${range}`}
                                onClick={() => remove.mutate(slot.id)}
                              >
                                Quitar
                              </Button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
          </ul>
        )}
      </CardContainer>
    </main>
  );
};
