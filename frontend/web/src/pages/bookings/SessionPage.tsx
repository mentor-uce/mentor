import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  buildRoomEmbedUrl,
  useSessionBookingQuery,
  useVideoRoomQuery,
} from '@/features/session';
import { formatSlotDay, formatSlotRange } from '@/features/catalog/model/buildSearchParams';
import { VideoRoomError } from '@/ports';
import type { VideoRoomPort } from '@/ports';
import { AlertBanner, Button, CardContainer, Spinner } from '@/shared/ui';

export interface SessionPageProps {
  /** Overrides the data source (tests, Storybook). Defaults to the real API adapter. */
  readonly port?: VideoRoomPort;
}

/** Spanish message and tone for each reason the room cannot be joined. */
function describeRoomError(error: Error): {
  readonly title: string;
  readonly message: string;
  readonly variant: 'warning' | 'error';
  readonly retry: boolean;
} {
  if (error instanceof VideoRoomError) {
    switch (error.reason) {
      case 'PROVISIONING':
        return {
          title: 'Preparando la sala',
          message: 'La sala de video aún se está preparando. Vuelve a intentarlo en unos segundos.',
          variant: 'warning',
          retry: true,
        };
      case 'PROVIDER_UNAVAILABLE':
        return {
          title: 'Servicio de video no disponible',
          message: 'El proveedor de video tiene un problema temporal. Inténtalo de nuevo en un momento.',
          variant: 'error',
          retry: true,
        };
      case 'NOT_AVAILABLE':
        return {
          title: 'La sala no está disponible',
          message:
            'Solo puedes entrar poco antes y poco después del horario de una tutoría virtual confirmada.',
          variant: 'warning',
          retry: false,
        };
      case 'PAYMENT_NOT_HELD':
        return {
          title: 'Falta completar el pago',
          message: 'Debes completar el pago de esta reserva antes de entrar a la sala.',
          variant: 'warning',
          retry: false,
        };
      case 'FORBIDDEN':
        return {
          title: 'No tienes acceso a esta sesión',
          message: 'Solo el estudiante y el tutor de la reserva pueden entrar a la sala.',
          variant: 'error',
          retry: false,
        };
    }
  }
  return {
    title: 'No se pudo entrar a la sala',
    message: 'Revisa tu conexión e inténtalo de nuevo.',
    variant: 'error',
    retry: true,
  };
}

/**
 * Session page (`/session/:bookingId`, MEN-227): shows the booking and embeds the external
 * video room once the participant presses "Unirme a la sala" (that click also gives the
 * browser the user gesture that camera and microphone prompts need).
 */
export const SessionPage: React.FC<SessionPageProps> = ({ port }) => {
  const { bookingId } = useParams<{ bookingId: string }>();
  const booking = useSessionBookingQuery(bookingId, port);
  const [joining, setJoining] = useState(false);
  const room = useVideoRoomQuery(bookingId, joining, port);

  const backLink = (
    <Link to="/dashboard" className="font-sans text-sm font-semibold text-indigo hover:underline">
      ← Volver al panel
    </Link>
  );

  if (booking.isLoading) {
    return (
      <div className="flex justify-center py-16" role="status">
        <Spinner />
        <span className="sr-only">Cargando la sesión</span>
      </div>
    );
  }

  if (booking.isError || !booking.data) {
    const info = describeRoomError(booking.error ?? new Error('unknown'));
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-6">
        {backLink}
        <AlertBanner
          variant={info.variant}
          title={info.title}
          message={info.message}
          action={
            info.retry ? (
              <Button size="sm" variant="outline" onClick={() => void booking.refetch()}>
                Reintentar
              </Button>
            ) : undefined
          }
        />
      </div>
    );
  }

  const data = booking.data;
  const title = data.serviceTitle ?? data.subject ?? 'Tutoría';
  const embedUrl = room.data ? buildRoomEmbedUrl(room.data.joinUrl, room.data.accessToken) : null;
  const roomError = room.error ? describeRoomError(room.error) : null;

  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 px-4 py-6">
      {backLink}
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold text-noche">{title}</h1>
        <p className="font-sans text-sm text-slate-600">
          {formatSlotDay(data.startsAt)} · {formatSlotRange(data.startsAt, data.endsAt)}
        </p>
      </header>

      {data.status !== 'CONFIRMED' ? (
        <AlertBanner
          variant="warning"
          title="Esta reserva no está confirmada"
          message="La sala de video solo está disponible para reservas confirmadas."
        />
      ) : (
        <>
          {embedUrl ? (
            <iframe
              title="Sala de video"
              src={embedUrl}
              allow="camera; microphone; fullscreen; display-capture; autoplay"
              referrerPolicy="no-referrer"
              className="h-[70vh] min-h-[360px] w-full rounded-2xl border border-mentor-border bg-noche"
            />
          ) : (
            <CardContainer variant="bordered" className="space-y-3 p-5">
              <p className="font-sans text-sm text-slate-600">
                Entra a la sala cuando sea la hora. Tu navegador te pedirá permiso para usar la cámara
                y el micrófono.
              </p>
              {room.isSuccess && !embedUrl && (
                <AlertBanner
                  variant="error"
                  title="Enlace de sala no válido"
                  message="El proveedor devolvió un enlace que no es seguro. Avisa al equipo."
                />
              )}
              {roomError && (
                <AlertBanner
                  variant={roomError.variant}
                  title={roomError.title}
                  message={roomError.message}
                />
              )}
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  isLoading={room.isFetching}
                  onClick={() => (joining ? void room.refetch() : setJoining(true))}
                >
                  {roomError?.retry ? 'Reintentar' : 'Unirme a la sala'}
                </Button>
              </div>
            </CardContainer>
          )}
        </>
      )}
    </main>
  );
};
