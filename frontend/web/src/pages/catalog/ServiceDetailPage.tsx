import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useCreateBookingMutation } from '@/features/bookings';
import {
  useServiceDetailQuery,
  useServiceSchedulesQuery,
} from '@/features/catalog/hooks/useServiceDetailQuery';
import {
  formatPriceCents,
  formatSlotDay,
  formatSlotRange,
} from '@/features/catalog/model/buildSearchParams';
import { useAuthStore } from '@/features/identity';
import {
  DuplicateBookingError,
  ServiceNotFoundError,
  SlotTakenError,
} from '@/ports';
import type {
  BookingsPort,
  ScheduleResponse,
  ServiceDetailPort,
  ServiceResponse,
} from '@/ports';
import { AlertBanner, Avatar, Badge, Button, CardContainer, Spinner } from '@/shared/ui';

export interface ServiceDetailPageProps {
  /** Injectable service data source. */
  readonly port?: ServiceDetailPort;
  /** Injectable booking transport port (defaults to real API adapter). */
  readonly bookingsPort?: BookingsPort;
  /** Reference time for "Hoy"/"Mañana" labels (injectable for tests). */
  readonly now?: Date;
  /** Optional callback notified when requesting a booking for the chosen slot. */
  readonly onRequest?: (service: ServiceResponse, slot: ScheduleResponse) => void;
}

const SEARCH_PATH = '/search';

/** Groups slots (already ordered by the API) by their day label, keeping the order. */
function groupByDay(slots: ScheduleResponse[], now?: Date): [string, ScheduleResponse[]][] {
  const groups = new Map<string, ScheduleResponse[]>();
  for (const slot of slots) {
    const day = formatSlotDay(slot.startsAt, now);
    groups.set(day, [...(groups.get(day) ?? []), slot]);
  }
  return [...groups.entries()];
}

/** Service detail: tutor, description, price, meeting point, slot picker, and booking request. */
export const ServiceDetailPage: React.FC<ServiceDetailPageProps> = ({
  port,
  bookingsPort,
  now,
  onRequest,
}) => {
  const { serviceId = '' } = useParams<{ serviceId: string }>();
  const detail = useServiceDetailQuery(serviceId, port);
  const schedules = useServiceSchedulesQuery(serviceId, port);
  const bookingMutation = useCreateBookingMutation(bookingsPort);
  const currentUser = useAuthStore((state) => state.user);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const backLink = (
    <Link to={SEARCH_PATH} className="inline-block py-3 -my-3 font-sans text-sm font-semibold text-indigo hover:underline">
      ← Volver a la búsqueda
    </Link>
  );

  if (detail.isLoading) {
    return (
      <div className="flex justify-center py-16" role="status">
        <Spinner />
        <span className="sr-only">Cargando tutoría</span>
      </div>
    );
  }

  if (detail.error instanceof ServiceNotFoundError) {
    return (
      <div className="space-y-4">
        {backLink}
        <AlertBanner
          variant="warning"
          title="No encontramos esta tutoría"
          message="Es posible que ya no esté disponible. Vuelve a la búsqueda para ver otras opciones."
        />
      </div>
    );
  }

  if (detail.isError || !detail.data) {
    return (
      <div className="space-y-4">
        {backLink}
        <AlertBanner
          variant="error"
          title="No se pudo cargar la tutoría"
          message="Inténtalo de nuevo en unos segundos."
          action={
            <Button size="sm" variant="outline" onClick={() => void detail.refetch()}>
              Reintentar
            </Button>
          }
        />
      </div>
    );
  }

  const service = detail.data;
  const tutorName = service.tutor.fullName ?? 'Tutor';
  const isFree = service.sessionPriceCents === 0;
  const slots = schedules.data?.content ?? [];
  const selected = slots.find((s) => s.id === selectedId && s.status === 'AVAILABLE') ?? null;

  const isOwnService = Boolean(currentUser && currentUser.id === service.tutor.id);
  const lacksStudentRole = Boolean(currentUser && !currentUser.roles.includes('STUDENT'));
  const canRequestBooking = !isOwnService && !lacksStudentRole;

  const handleSelectSlot = (slotId: string) => {
    setSelectedId(slotId);
    bookingMutation.resetBookingFeedback();
  };

  const handleRequestBooking = () => {
    if (!selected || !canRequestBooking || bookingMutation.isPending) return;
    onRequest?.(service, selected);
    bookingMutation.mutate(
      { serviceId: service.id, slotId: selected.id },
      {
        onSuccess: () => {
          setSelectedId(null);
        },
      },
    );
  };

  const renderBookingError = () => {
    if (!bookingMutation.isError || !bookingMutation.error) return null;

    if (bookingMutation.error instanceof SlotTakenError) {
      return (
        <AlertBanner
          variant="warning"
          title="Horario no disponible"
          message="Este horario ya fue confirmado para otro estudiante. Elige otro bloque disponible."
        />
      );
    }

    if (bookingMutation.error instanceof DuplicateBookingError) {
      return (
        <AlertBanner
          variant="warning"
          title="Solicitud ya enviada"
          message="Ya enviaste una solicitud para este horario. Revisa el estado en tus reservas."
        />
      );
    }

    return (
      <AlertBanner
        variant="error"
        title="No se pudo enviar la solicitud"
        message={bookingMutation.error.message || 'Ocurrió un error al solicitar la tutoría.'}
        action={
          <Button
            size="sm"
            variant="outline"
            disabled={!selected || bookingMutation.isPending}
            onClick={handleRequestBooking}
          >
            Reintentar
          </Button>
        }
      />
    );
  };

  return (
    <div className="space-y-6">
      {backLink}

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Avatar name={tutorName} size="lg" />
          <div className="space-y-0.5">
            <h1 className="font-heading text-2xl font-bold text-noche tablet:text-3xl">
              {service.title}
            </h1>
            <p className="font-sans text-sm text-slate-600">
              <Link
                to={`/tutors/${service.tutor.id}`}
                className="font-semibold text-indigo hover:underline"
              >
                {tutorName}
              </Link>{' '}
              · {service.subject}
            </p>
          </div>
        </div>
        <Badge variant={service.modality === 'VIRTUAL' ? 'info' : 'confirmed'}>
          {service.modality === 'VIRTUAL' ? 'Online' : 'Presencial'}
        </Badge>
      </header>

      <div className="grid gap-6 tablet:grid-cols-[1fr_340px]">
        <CardContainer variant="bordered" className="space-y-4 p-5">
          <section className="space-y-1">
            <h2 className="font-heading text-sm font-bold text-noche">Descripción</h2>
            <p className="font-sans text-sm text-slate-700">{service.description}</p>
          </section>
          <dl className="grid grid-cols-2 gap-4 font-sans text-sm">
            <div>
              <dt className="text-xs text-slate-500">Duración</dt>
              <dd className="font-semibold text-noche">{service.durationMinutes} minutos</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Precio</dt>
              <dd className="font-heading font-bold text-indigo">
                {isFree ? 'Gratis' : `${formatPriceCents(service.sessionPriceCents)} por sesión`}
              </dd>
            </div>
            {service.modality === 'IN_PERSON' && service.meetingPoint && (
              <div className="col-span-2">
                <dt className="text-xs text-slate-500">Punto de encuentro</dt>
                <dd className="font-semibold text-noche">{service.meetingPoint}</dd>
              </div>
            )}
          </dl>
        </CardContainer>

        <CardContainer variant="bordered" className="space-y-4 p-5">
          <h2 className="font-heading text-sm font-bold text-noche">Horarios disponibles</h2>

          {schedules.isLoading && (
            <div className="flex justify-center py-6" role="status">
              <Spinner />
              <span className="sr-only">Cargando horarios</span>
            </div>
          )}

          {schedules.isError && (
            <AlertBanner
              variant="error"
              title="No se pudieron cargar los horarios"
              message="Inténtalo de nuevo en unos segundos."
              action={
                <Button size="sm" variant="outline" onClick={() => void schedules.refetch()}>
                  Reintentar
                </Button>
              }
            />
          )}

          {schedules.isSuccess && slots.length === 0 && (
            <p className="font-sans text-sm text-slate-600">
              Este tutor aún no tiene horarios disponibles.
            </p>
          )}

          {groupByDay(slots, now).map(([day, daySlots]) => (
            <div key={day} className="space-y-2">
              <p className="font-sans text-xs font-semibold uppercase text-slate-500">{day}</p>
              <div className="flex flex-wrap gap-2">
                {daySlots.map((slot) => {
                  const reserved = slot.status === 'RESERVED';
                  return (
                    <Button
                      key={slot.id}
                      size="sm"
                      variant={slot.id === selected?.id ? 'primary' : 'outline'}
                      disabled={reserved || !canRequestBooking || bookingMutation.isPending}
                      aria-pressed={slot.id === selected?.id}
                      aria-label={`${day}, ${formatSlotRange(slot.startsAt, slot.endsAt)}${reserved ? ' · Reservado' : ''}`}
                      onClick={() => handleSelectSlot(slot.id)}
                    >
                      {formatSlotRange(slot.startsAt, slot.endsAt)}
                      {reserved ? ' · Reservado' : ''}
                    </Button>
                  );
                })}
              </div>
            </div>
          ))}

          {bookingMutation.isSuccess && bookingMutation.data.status === 'PENDING' && (
            <AlertBanner
              variant="success"
              title="Request sent, waiting for the tutor"
              message="Tu solicitud quedó pendiente de confirmación por parte del tutor."
            />
          )}

          {renderBookingError()}

          {isOwnService && (
            <p className="font-sans text-xs text-slate-500">
              Esta es tu propia tutoría. No puedes solicitar reservas en tus propios horarios.
            </p>
          )}

          {lacksStudentRole && (
            <p className="font-sans text-xs text-slate-500">
              Necesitas una cuenta con rol de estudiante para solicitar una tutoría.
            </p>
          )}

          {canRequestBooking && (
            <Button
              fullWidth
              variant="primary"
              disabled={!selected || bookingMutation.isPending}
              onClick={handleRequestBooking}
            >
              {bookingMutation.isPending ? 'Enviando solicitud...' : 'Solicitar tutoría'}
            </Button>
          )}
        </CardContainer>
      </div>
    </div>
  );
};