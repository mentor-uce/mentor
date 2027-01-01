import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { serviceDetailApiAdapter } from '@/adapters';
import { useCancelBookingMutation, useMyBookingsQuery } from '@/features/bookings';
import { formatPriceCents, formatSlotDay, formatSlotRange } from '@/features/catalog/model/buildSearchParams';
import type {
    BookingResponse,
    BookingsPort,
    BookingStatus,
    ServiceDetailPort,
} from '@/ports';
import { AlertBanner, Avatar, Badge, Button, CardContainer, Input, Spinner } from '@/shared/ui';
import type { BadgeVariant } from '@/shared/ui';

export interface MyBookingsPageProps {
    /** Overrides the bookings data source (tests, Storybook). Defaults to the real API adapter. */
    readonly port?: BookingsPort;
    /** Optional service detail port used to resolve tutor names when the booking DTO lacks `tutorName` (MEN-143). */
    readonly serviceDetailPort?: ServiceDetailPort;
    /** Reference clock for relative day labels ("Hoy"/"Mañana"). */
    readonly now?: Date;
}

export const MY_BOOKINGS_PATH = '/bookings';
const PAGE_SIZE = 10;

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

/** "Mis reservas" (MEN-193): paginated student booking list with status badges and cancellation modal. */
export const MyBookingsPage: React.FC<MyBookingsPageProps> = ({
    port,
    serviceDetailPort = serviceDetailApiAdapter,
    now,
}) => {
    const navigate = useNavigate();
    const [statusFilter, setStatusFilter] = useState<BookingStatus | 'ALL'>('ALL');
    const [page, setPage] = useState(0);
    const [resolvedServices, setResolvedServices] = useState<
        Record<string, { tutorName: string; serviceTitle: string }>
    >({});

    // Cancellation modal state
    const [bookingToCancel, setBookingToCancel] = useState<BookingResponse | null>(null);
    const [cancelReason, setCancelReason] = useState('');
    const [cancelSuccessMessage, setCancelSuccessMessage] = useState<string | null>(null);

    const query = useMyBookingsQuery(
        {
            role: 'STUDENT',
            ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
            page,
            size: PAGE_SIZE,
        },
        port,
    );

    const cancelMutation = useCancelBookingMutation(port);

    const bookings = useMemo(() => query.data?.content ?? [], [query.data]);
    const totalPages = query.data?.totalPages ?? 1;

    // Enrich tutor names & service titles when GET /bookings/mine omits human-readable names (see MEN-143)
    useEffect(() => {
        const missingServiceIds = Array.from(
            new Set(
                bookings
                    .filter(
                        (b) =>
                            (isUuidLike(b.tutorName) || !b.serviceTitle) &&
                            !resolvedServices[b.serviceId],
                    )
                    .map((b) => b.serviceId),
            ),
        );

        if (missingServiceIds.length === 0) return;

        let cancelled = false;
        void Promise.all(
            missingServiceIds.map(async (serviceId) => {
                try {
                    const svc = await serviceDetailPort.getById(serviceId);
                    const safeTutorName = isUuidLike(svc.tutor.fullName)
                        ? 'Tutor verificado UCE'
                        : svc.tutor.fullName!.trim();
                    return [serviceId, { tutorName: safeTutorName, serviceTitle: svc.title }] as const;
                } catch {
                    return [
                        serviceId,
                        { tutorName: 'Tutor verificado UCE', serviceTitle: 'Sesión de tutoría' },
                    ] as const;
                }
            }),
        ).then((entries) => {
            if (cancelled) return;
            setResolvedServices((prev) => {
                const next = { ...prev };
                for (const [id, info] of entries) {
                    next[id] = info;
                }
                return next;
            });
        });

        return () => {
            cancelled = true;
        };
    }, [bookings, resolvedServices, serviceDetailPort]);

    const resolveTutorDisplay = (booking: BookingResponse): string => {
        if (!isUuidLike(booking.tutorName)) {
            return booking.tutorName!.trim();
        }
        const cached = resolvedServices[booking.serviceId];
        if (cached && !isUuidLike(cached.tutorName)) {
            return cached.tutorName;
        }
        return 'Tutor verificado UCE';
    };

    const resolveTitleDisplay = (booking: BookingResponse): string => {
        if (booking.serviceTitle?.trim()) {
            return booking.serviceTitle.trim();
        }
        return resolvedServices[booking.serviceId]?.serviceTitle ?? 'Sesión de tutoría';
    };

    const handleOpenCancelModal = (booking: BookingResponse) => {
        cancelMutation.reset();
        setCancelSuccessMessage(null);
        setCancelReason('');
        setBookingToCancel(booking);
    };

    const handleCloseCancelModal = () => {
        if (cancelMutation.isPending) return;
        setBookingToCancel(null);
        setCancelReason('');
    };

    const handleConfirmCancel = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!bookingToCancel) return;

        try {
            await cancelMutation.mutateAsync({
                bookingId: bookingToCancel.id,
                serviceId: bookingToCancel.serviceId,
                reason: cancelReason,
            });
            const cancelledTitle = resolveTitleDisplay(bookingToCancel);
            setBookingToCancel(null);
            setCancelReason('');
            setCancelSuccessMessage(`Tu reserva para "${cancelledTitle}" fue cancelada.`);
        } catch {
            // Error surfaced inside the dialog via cancelMutation.error
        }
    };

    const canCancelBooking = (booking: BookingResponse): boolean =>
        booking.allowedActions.includes('CANCEL') ||
        booking.status === 'PENDING' ||
        booking.status === 'CONFIRMED';

    return (
        <main className="mx-auto w-full max-w-3xl space-y-5 px-4 py-6">
            <header className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h1 className="font-heading text-2xl font-bold text-noche">Mis reservas</h1>
                    <p className="font-sans text-sm text-slate-600">
                        Consulta el estado de tus solicitudes de tutoría y cancela a tiempo si lo necesitas.
                    </p>
                </div>
                <Button size="sm" variant="primary" onClick={() => navigate('/search')}>
                    Explorar tutorías
                </Button>
            </header>

            {/* Status filter tabs */}
            <div
                role="tablist"
                aria-label="Filtrar reservas por estado"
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
                            className={`rounded-full px-3.5 py-1.5 font-sans text-xs font-semibold transition-colors ${active
                                    ? 'bg-indigo text-white shadow-sm'
                                    : 'border border-mentor-border bg-white text-slate-700 hover:bg-indigo-soft/50'
                                }`}
                        >
                            {filter.label}
                        </button>
                    );
                })}
            </div>

            {cancelSuccessMessage && (
                <AlertBanner
                    variant="success"
                    title="Reserva cancelada"
                    message={cancelSuccessMessage}
                    action={
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setCancelSuccessMessage(null)}
                        >
                            Cerrar
                        </Button>
                    }
                />
            )}
            {query.isLoading ? (
                <div className="flex justify-center py-12" role="status">
                    <Spinner />
                    <span className="sr-only">Cargando tus reservas</span>
                </div>
            ) : query.isError ? (
                <AlertBanner
                    variant="error"
                    title="No se pudieron cargar tus reservas"
                    message="Revisa tu conexión e inténtalo de nuevo."
                    action={
                        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
                            Reintentar
                        </Button>
                    }
                />
            ) : bookings.length === 0 ? (
                <CardContainer variant="bordered" className="space-y-3 p-6 text-center">
                    <h2 className="font-heading text-base font-bold text-noche">
                        {statusFilter === 'ALL'
                            ? 'Aún no tienes reservas registradas'
                            : 'No hay reservas con este estado'}
                    </h2>
                    <p className="font-sans text-sm text-slate-600">
                        {statusFilter === 'ALL'
                            ? 'Explora las tutorías disponibles y solicita tu primera sesión.'
                            : 'Prueba cambiando el filtro de estado o explora nuevas tutorías.'}
                    </p>
                    <div className="pt-1">
                        <Button variant="primary" onClick={() => navigate('/search')}>
                            Buscar tutorías
                        </Button>
                    </div>
                </CardContainer>
            ) : (
                <>
                    <ul className="space-y-3" aria-label="Lista de mis reservas">
                        {bookings.map((booking) => {
                            const meta = STATUS_META[booking.status];
                            const tutorName = resolveTutorDisplay(booking);
                            const serviceTitle = resolveTitleDisplay(booking);
                            const dayLabel = formatSlotDay(booking.startsAt, now);
                            const timeRange = formatSlotRange(booking.startsAt, booking.endsAt);

                            return (
                                <li key={booking.id}>
                                    <CardContainer variant="bordered" className="space-y-3 p-4">
                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                            <div className="space-y-1">
                                                <h2 className="font-heading text-base font-bold text-noche">
                                                    {serviceTitle}
                                                </h2>
                                                <div className="flex items-center gap-2">
                                                    <Avatar name={tutorName} size="sm" />
                                                    <span className="font-sans text-xs font-medium text-slate-700">
                                                        Tutor: <strong className="font-semibold text-noche">{tutorName}</strong>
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
                                                Nota: {booking.note}
                                            </p>
                                        )}

                                        {canCancelBooking(booking) && (
                                            <div className="flex justify-end gap-2 pt-1">
                                                {booking.status === 'CONFIRMED' && (
                                                    <Button
                                                        size="sm"
                                                        variant="primary"
                                                        onClick={() => navigate(`/session/${booking.id}`)}
                                                        aria-label={`Entrar a la sesión ${serviceTitle}`}
                                                    >
                                                        Entrar a la sesión
                                                    </Button>
                                                )}
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => handleOpenCancelModal(booking)}
                                                    aria-label={`Cancelar reserva ${serviceTitle}`}
                                                >
                                                    Cancelar reserva
                                                </Button>
                                            </div>
                                        )}
                                    </CardContainer>
                                </li>
                            );
                        })}
                    </ul>

                    {totalPages > 1 && (
                        <nav
                            aria-label="Paginación de reservas"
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

            {/* Cancellation Confirmation Dialog */}
            {bookingToCancel && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="cancel-booking-dialog-title"
                    className="fixed inset-0 z-50 !mt-0 flex items-center justify-center bg-noche/50 p-4"
                >
                    <CardContainer
                        variant="elevated"
                        className="w-full max-w-md space-y-4 bg-white p-6"
                    >
                        <div className="space-y-1">
                            <h2
                                id="cancel-booking-dialog-title"
                                className="font-heading text-lg font-bold text-noche"
                            >
                                ¿Cancelar esta reserva?
                            </h2>
                            <p className="font-sans text-sm text-slate-600">
                                Se liberará el horario de{' '}
                                <strong className="text-noche">{resolveTitleDisplay(bookingToCancel)}</strong> con{' '}
                                <strong className="text-noche">{resolveTutorDisplay(bookingToCancel)}</strong>.
                            </p>
                        </div>

                        {cancelMutation.isError && (
                            <AlertBanner
                                variant="error"
                                title="No se pudo cancelar la reserva"
                                message={
                                    cancelMutation.error?.message ||
                                    'Inténtalo nuevamente en unos segundos.'
                                }
                            />
                        )}

                        <form onSubmit={(e) => void handleConfirmCancel(e)} className="space-y-4">
                            <div className="space-y-1.5">
                                <label
                                    htmlFor="cancel-booking-reason"
                                    className="block font-sans text-xs font-semibold text-noche"
                                >
                                    Motivo de cancelación (opcional)
                                </label>
                                <Input
                                    id="cancel-booking-reason"
                                    value={cancelReason}
                                    onChange={(e) => setCancelReason(e.target.value)}
                                    placeholder="Ej. Cruce de horario con laboratorio"
                                    disabled={cancelMutation.isPending}
                                />
                            </div>

                            <div className="flex flex-wrap justify-end gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={cancelMutation.isPending}
                                    onClick={handleCloseCancelModal}
                                >
                                    Volver
                                </Button>
                                <Button
                                    type="submit"
                                    size="sm"
                                    variant="primary"
                                    isLoading={cancelMutation.isPending}
                                >
                                    Confirmar cancelación
                                </Button>
                            </div>
                        </form>
                    </CardContainer>
                </div>
            )}
        </main>
    );
};