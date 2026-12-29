import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { serviceDetailApiAdapter } from '@/adapters';
import {
  useConfirmBookingMutation,
  useMyBookingsQuery,
  useRejectBookingMutation,
} from '@/features/bookings';
import {
  formatPriceCents,
  formatSlotDay,
  formatSlotRange,
} from '@/features/catalog/model/buildSearchParams';
import {
  InvalidBookingTransitionError,
  SlotTakenError,
} from '@/ports';
import type {
  BookingResponse,
  BookingsPort,
  BookingStatus,
  ServiceDetailPort,
} from '@/ports';
import {
  AlertBanner,
  Avatar,
  Badge,
  Button,
  CardContainer,
  Input,
  Spinner,
} from '@/shared/ui';
import type { BadgeVariant } from '@/shared/ui';

export interface TutorBookingsPageProps {
  /** Overrides the bookings data source (tests, Storybook). Defaults to the real API adapter. */
  readonly port?: BookingsPort;
  /** Optional service detail port used to enrich service titles when absent from the booking DTO. */
  readonly serviceDetailPort?: ServiceDetailPort;
  /** Reference clock for relative day labels ("Hoy"/"Mañana"). */
  readonly now?: Date;
}

export const TUTOR_BOOKINGS_PATH = '/tutor/bookings';
const PAGE_SIZE = 10;
const MAX_REASON_LENGTH = 500;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuidLike(value: string | null | undefined): boolean {
  return !value || UUID_PATTERN.test(value.trim());
}

const STATUS_META: Record<
  BookingStatus,
  { readonly label: string; readonly variant: BadgeVariant }
> = {
  PENDING: { label: 'Pendiente', variant: 'pending' },
  CONFIRMED: { label: 'Confirmada', variant: 'confirmed' },
  REJECTED: { label: 'Rechazada', variant: 'error' },
  CANCELLED: { label: 'Cancelada', variant: 'neutral' },
};

const STATUS_FILTERS: ReadonlyArray<{
  readonly value: BookingStatus | 'ALL';
  readonly label: string;
}> = [
  { value: 'ALL', label: 'Todas' },
  { value: 'PENDING', label: 'Pendientes' },
  { value: 'CONFIRMED', label: 'Confirmadas' },
  { value: 'REJECTED', label: 'Rechazadas' },
  { value: 'CANCELLED', label: 'Canceladas' },
];

function buildFriendlyActionError(error: unknown, fallback: string): {
  readonly title: string;
  readonly message: string;
} {
  if (error instanceof SlotTakenError) {
    return {
      title: 'Horario ya asignado',
      message:
        'Este horario ya fue confirmado para otro estudiante. Actualizamos la lista de solicitudes.',
    };
  }
  if (error instanceof InvalidBookingTransitionError) {
    return {
      title: 'La solicitud ya cambió de estado',
      message:
        'Esta reserva ya fue atendida, cancelada o la sesión ya comenzó. Actualizamos la lista de solicitudes.',
    };
  }
  return {
    title: fallback,
    message: error instanceof Error && error.message ? error.message : 'Inténtalo nuevamente.',
  };
}

/**
 * Tutor view of incoming booking requests (MEN-198, Contract 04.05 section 2.3.1):
 * paginated list via `GET /bookings/mine?role=TUTOR`, showing Confirm/Reject for upcoming PENDING requests.
 */
export const TutorBookingsPage: React.FC<TutorBookingsPageProps> = ({
  port,
  serviceDetailPort = serviceDetailApiAdapter,
  now,
}) => {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<BookingStatus | 'ALL'>('ALL');
  const [page, setPage] = useState(0);
  const [resolvedTitles, setResolvedTitles] = useState<Record<string, string>>({});

  // Banner feedback state
  const [feedbackBanner, setFeedbackBanner] = useState<{
    readonly variant: 'success' | 'error';
    readonly title: string;
    readonly message: string;
  } | null>(null);

  // Track which booking is currently being confirmed
  const [confirmingBookingId, setConfirmingBookingId] = useState<string | null>(null);

  // Reject modal state
  const [bookingToReject, setBookingToReject] = useState<BookingResponse | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const query = useMyBookingsQuery(
    {
      role: 'TUTOR',
      ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
      page,
      size: PAGE_SIZE,
    },
    port,
  );

  const confirmMutation = useConfirmBookingMutation(port);
  const rejectMutation = useRejectBookingMutation(port);

  const bookings = useMemo(() => query.data?.content ?? [], [query.data]);
  const totalPages = query.data?.totalPages ?? 1;

  // Enrich service titles when GET /bookings/mine omits human-readable service metadata
  useEffect(() => {
    const missingServiceIds = Array.from(
      new Set(
        bookings
          .filter((b) => !b.serviceTitle && !resolvedTitles[b.serviceId])
          .map((b) => b.serviceId),
      ),
    );

    if (missingServiceIds.length === 0) return;

    let cancelled = false;
    void Promise.all(
      missingServiceIds.map(async (serviceId) => {
        try {
          const svc = await serviceDetailPort.getById(serviceId);
          return [serviceId, svc.title] as const;
        } catch {
          return [serviceId, 'Sesión de tutoría'] as const;
        }
      }),
    ).then((entries) => {
      if (cancelled) return;
      setResolvedTitles((prev) => {
        const next = { ...prev };
        for (const [id, title] of entries) {
          next[id] = title;
        }
        return next;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [bookings, resolvedTitles, serviceDetailPort]);

  const resolveStudentDisplay = (booking: BookingResponse): string => {
    if (!isUuidLike(booking.studentName)) {
      return booking.studentName!.trim();
    }
    return 'Estudiante UCE';
  };

  const resolveTitleDisplay = (booking: BookingResponse): string => {
    if (booking.serviceTitle?.trim()) {
      return booking.serviceTitle.trim();
    }
    return resolvedTitles[booking.serviceId] ?? 'Sesión de tutoría';
  };

  const handleConfirmRequest = async (booking: BookingResponse) => {
    setFeedbackBanner(null);
    setConfirmingBookingId(booking.id);

    try {
      await confirmMutation.mutateAsync({
        bookingId: booking.id,
        serviceId: booking.serviceId,
      });
      setFeedbackBanner({
        variant: 'success',
        title: 'Solicitud confirmada',
        message: `Confirmaste la tutoría con ${resolveStudentDisplay(booking)}.`,
      });
    } catch (error) {
      const friendly = buildFriendlyActionError(error, 'No se pudo confirmar la solicitud');
      setFeedbackBanner({
        variant: 'error',
        title: friendly.title,
        message: friendly.message,
      });
    } finally {
      setConfirmingBookingId(null);
    }
  };

  const handleOpenRejectModal = (booking: BookingResponse) => {
    rejectMutation.reset();
    setFeedbackBanner(null);
    setRejectReason('');
    setBookingToReject(booking);
  };

  const handleCloseRejectModal = () => {
    if (rejectMutation.isPending) return;
    setBookingToReject(null);
    setRejectReason('');
  };

  const handleSubmitReject = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!bookingToReject) return;

    const target = bookingToReject;
    try {
      await rejectMutation.mutateAsync({
        bookingId: target.id,
        serviceId: target.serviceId,
        reason: rejectReason,
      });
      setBookingToReject(null);
      setRejectReason('');
      setFeedbackBanner({
        variant: 'success',
        title: 'Solicitud rechazada',
        message: `Rechazaste la solicitud de ${resolveStudentDisplay(target)}.`,
      });
    } catch (error) {
      const friendly = buildFriendlyActionError(error, 'No se pudo rechazar la solicitud');
      setBookingToReject(null);
      setRejectReason('');
      setFeedbackBanner({
        variant: 'error',
        title: friendly.title,
        message: friendly.message,
      });
    }
  };

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 px-4 py-6">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold text-noche">
          Solicitudes de tutoría
        </h1>
        <p className="font-sans text-sm text-slate-600">
          Revisa las solicitudes recibidas de estudiantes y confirma o rechaza cada horario.
        </p>
      </header>

      {/* Status filter tabs */}
      <div
        role="tablist"
        aria-label="Filtrar solicitudes por estado"
        className="flex flex-wrap gap-2"
      >
        {STATUS_FILTERS.map((filter) => {
          const active = statusFilter === filter.value;
          return (
            <button
              key={filter.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setStatusFilter(filter.value);
                setPage(0);
              }}
              className={`rounded-full px-3.5 py-1.5 font-sans text-xs font-semibold transition-colors ${
                active
                  ? 'bg-indigo text-white shadow-sm'
                  : 'border border-mentor-border bg-white text-slate-700 hover:bg-indigo-soft/50'
              }`}
            >
              {filter.label}
            </button>
          );
        })}
      </div>

      {feedbackBanner && (
        <AlertBanner
          variant={feedbackBanner.variant}
          title={feedbackBanner.title}
          message={feedbackBanner.message}
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => setFeedbackBanner(null)}
            >
              Cerrar
            </Button>
          }
        />
      )}

      {query.isLoading ? (
        <div className="flex justify-center py-12" role="status">
          <Spinner />
          <span className="sr-only">Cargando solicitudes de tutoría</span>
        </div>
      ) : query.isError ? (
        <AlertBanner
          variant="error"
          title="No se pudieron cargar las solicitudes"
          message="Revisa tu conexión e inténtalo de nuevo."
          action={
            <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
              Reintentar
            </Button>
          }
        />
      ) : bookings.length === 0 ? (
        <CardContainer variant="bordered" className="space-y-2 p-6 text-center">
          <h2 className="font-heading text-base font-bold text-noche">
            {statusFilter === 'ALL'
              ? 'Aún no tienes solicitudes de reserva'
              : 'No hay solicitudes con este estado'}
          </h2>
          <p className="font-sans text-sm text-slate-600">
            {statusFilter === 'ALL'
              ? 'Cuando un estudiante solicite uno de tus horarios disponibles aparecerá aquí.'
              : 'Prueba cambiando el filtro para revisar otras solicitudes.'}
          </p>
        </CardContainer>
      ) : (
        <>
          <ul className="space-y-3" aria-label="Lista de solicitudes de tutoría">
            {bookings.map((booking) => {
              const meta = STATUS_META[booking.status];
              const studentName = resolveStudentDisplay(booking);
              const serviceTitle = resolveTitleDisplay(booking);
              const dayLabel = formatSlotDay(booking.startsAt, now);
              const timeRange = formatSlotRange(booking.startsAt, booking.endsAt);

              const referenceTime = (now ?? new Date()).getTime();
              const isUpcoming = new Date(booking.startsAt).getTime() > referenceTime;
              const canConfirm = booking.status === 'PENDING' && isUpcoming;
              const canReject = canConfirm;
              const isConfirmingThis = confirmingBookingId === booking.id;

              return (
                <li key={booking.id}>
                  <CardContainer variant="bordered" className="space-y-3 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <h2 className="font-heading text-base font-bold text-noche">
                          {serviceTitle}
                        </h2>
                        <div className="flex items-center gap-2">
                          <Avatar name={studentName} size="sm" />
                          <span className="font-sans text-xs font-medium text-slate-700">
                            Estudiante:{' '}
                            <strong className="font-semibold text-noche">{studentName}</strong>
                          </span>
                        </div>
                      </div>

                      <Badge variant={meta.variant} showDot>
                        {meta.label}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-sans text-xs text-slate-600">
                      <span>
                        {dayLabel} · <strong className="text-noche">{timeRange}</strong>
                      </span>
                      <span>·</span>
                      <span className="font-semibold text-indigo">
                        {booking.agreedPriceCents > 0
                          ? formatPriceCents(booking.agreedPriceCents)
                          : 'Gratis'}
                      </span>
                    </div>

                    {booking.note && (
                      <p className="rounded-xl bg-hielo px-3 py-2 font-sans text-xs text-slate-700">
                        Nota del estudiante: {booking.note}
                      </p>
                    )}

                    {booking.status === 'CONFIRMED' && (
                      <div className="flex justify-end pt-1">
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => navigate(`/session/${booking.id}`)}
                          aria-label={`Entrar a la sesión con ${studentName}`}
                        >
                          Entrar a la sesión
                        </Button>
                      </div>
                    )}

                    {(canConfirm || canReject) && (
                      <div className="flex flex-wrap justify-end gap-2 pt-1">
                        {canReject && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isConfirmingThis || rejectMutation.isPending}
                            onClick={() => handleOpenRejectModal(booking)}
                            aria-label={`Rechazar solicitud de ${studentName}`}
                          >
                            Rechazar
                          </Button>
                        )}
                        {canConfirm && (
                          <Button
                            size="sm"
                            variant="primary"
                            isLoading={isConfirmingThis}
                            disabled={
                              (confirmingBookingId !== null && !isConfirmingThis) ||
                              rejectMutation.isPending
                            }
                            onClick={() => void handleConfirmRequest(booking)}
                            aria-label={`Confirmar solicitud de ${studentName}`}
                          >
                            Confirmar
                          </Button>
                        )}
                      </div>
                    )}
                  </CardContainer>
                </li>
              );
            })}
          </ul>

          {totalPages > 1 && (
            <nav
              aria-label="Paginación de solicitudes"
              className="flex items-center justify-between pt-2"
            >
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 0 || query.isFetching}
                onClick={() => setPage((prev) => Math.max(0, prev - 1))}
              >
                Anterior
              </Button>
              <span className="font-sans text-xs text-slate-600">
                Página {page + 1} de {totalPages}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={page + 1 >= totalPages || query.isFetching}
                onClick={() => setPage((prev) => prev + 1)}
              >
                Siguiente
              </Button>
            </nav>
          )}
        </>
      )}

      {/* Reject Request Dialog */}
      {bookingToReject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-booking-dialog-title"
          className="fixed inset-0 z-50 !mt-0 flex items-center justify-center bg-noche/50 p-4"
        >
          <CardContainer
            variant="elevated"
            className="w-full max-w-md space-y-4 bg-white p-6"
          >
            <div className="space-y-1">
              <h2
                id="reject-booking-dialog-title"
                className="font-heading text-lg font-bold text-noche"
              >
                ¿Rechazar solicitud de tutoría?
              </h2>
              <p className="font-sans text-sm text-slate-600">
                Vas a rechazar la solicitud de{' '}
                <strong className="text-noche">
                  {resolveStudentDisplay(bookingToReject)}
                </strong>{' '}
                para{' '}
                <strong className="text-noche">
                  {resolveTitleDisplay(bookingToReject)}
                </strong>
                .
              </p>
            </div>

            <form onSubmit={(e) => void handleSubmitReject(e)} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="reject-booking-reason"
                  className="block font-sans text-xs font-semibold text-noche"
                >
                  Motivo de rechazo (opcional)
                </label>
                <Input
                  id="reject-booking-reason"
                  value={rejectReason}
                  maxLength={MAX_REASON_LENGTH}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Ej. No tengo disponibilidad en ese horario"
                  disabled={rejectMutation.isPending}
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={rejectMutation.isPending}
                  onClick={handleCloseRejectModal}
                >
                  Volver
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  isLoading={rejectMutation.isPending}
                >
                  Confirmar rechazo
                </Button>
              </div>
            </form>
          </CardContainer>
        </div>
      )}
    </main>
  );
};