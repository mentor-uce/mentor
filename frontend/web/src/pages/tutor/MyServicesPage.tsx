import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatPriceCents } from '@/features/catalog/model/buildSearchParams';
import { useMyServicesQuery, useServiceStatusMutation } from '@/features/tutor-services/hooks/useTutorServices';
import type { TutorServiceResponse, TutorServicesPort } from '@/ports';
import { AlertBanner, Button, CardContainer, Input, Spinner } from '@/shared/ui';

export interface MyServicesPageProps {
  /** Overrides the data source (tests, Storybook). Defaults to the real API adapter. */
  readonly port?: TutorServicesPort;
}

export const TUTOR_SERVICES_PATH = '/tutor/services';

function matches(service: TutorServiceResponse, text: string): boolean {
  const needle = text.trim().toLowerCase();
  return !needle || `${service.title} ${service.subject}`.toLowerCase().includes(needle);
}

/** "Mis servicios" (Figma): the tutor's services with search and an edit action. */
export const MyServicesPage: React.FC<MyServicesPageProps> = ({ port }) => {
  const navigate = useNavigate();
  const query = useMyServicesQuery(port);
  const statusMutation = useServiceStatusMutation(port);
  const [text, setText] = useState('');

  const services = useMemo(() => query.data ?? [], [query.data]);
  const visible = services.filter((s) => matches(s, text));

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 px-4 py-6">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-noche">Mis servicios</h1>
          <p className="font-sans text-sm text-slate-600">
            Publica y edita tus tutorías. Sin precio, el servicio es gratuito.
          </p>
        </div>
        <Button size="sm" variant="primary" onClick={() => navigate(`${TUTOR_SERVICES_PATH}/new`)}>
          Nuevo servicio
        </Button>
      </header>

      {statusMutation.isError && (
        <AlertBanner
          variant="error"
          title="No se pudo cambiar el estado"
          message="Revertimos el cambio. Inténtalo de nuevo en unos segundos."
        />
      )}

      <Input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Buscar en mis servicios"
        aria-label="Buscar en mis servicios"
      />

      {query.isLoading ? (
        <div className="flex justify-center py-10" role="status">
          <Spinner />
          <span className="sr-only">Cargando tus servicios</span>
        </div>
      ) : query.isError ? (
        <AlertBanner
          variant="error"
          title="No se pudieron cargar tus servicios"
          message="Revisa tu conexión e inténtalo de nuevo."
          action={
            <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
              Reintentar
            </Button>
          }
        />
      ) : services.length === 0 ? (
        <CardContainer variant="bordered" className="space-y-3 p-6 text-center">
          <p className="font-sans text-sm text-slate-600">Aún no publicas ninguna tutoría.</p>
          <Button variant="primary" onClick={() => navigate(`${TUTOR_SERVICES_PATH}/new`)}>
            Publicar mi primera tutoría
          </Button>
        </CardContainer>
      ) : visible.length === 0 ? (
        <p className="py-6 text-center font-sans text-sm text-slate-600">
          Ningún servicio coincide con tu búsqueda.
        </p>
      ) : (
        <ul className="space-y-3">
          {visible.map((service) => (
            <li key={service.id}>
              <CardContainer variant="bordered" className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-sans text-sm font-semibold text-noche">{service.title}</h2>
                  <label className="flex shrink-0 items-center gap-2 font-sans text-xs text-slate-600">
                    <span>{service.status === 'ACTIVE' ? 'Publicado' : 'Pausado'}</span>
                    <input
                      type="checkbox"
                      role="switch"
                      className="h-4 w-8 cursor-pointer accent-indigo"
                      checked={service.status === 'ACTIVE'}
                      onChange={(e) =>
                        statusMutation.mutate({
                          serviceId: service.id,
                          status: e.target.checked ? 'ACTIVE' : 'PAUSED',
                        })
                      }
                      aria-label={`${service.status === 'ACTIVE' ? 'Pausar' : 'Publicar'} ${service.title}`}
                    />
                  </label>
                </div>
                <p className="font-sans text-xs text-slate-600">
                  {service.modality === 'VIRTUAL' ? 'Online' : 'Presencial'}
                  {' · '}
                  <span className="font-semibold text-indigo">
                    {service.hourlyPriceCents
                      ? `${formatPriceCents(service.hourlyPriceCents)} / h`
                      : 'Gratis'}
                  </span>
                  {' · '}
                  {service.freeSlotCount} libres
                </p>
                <div className="pt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    fullWidth
                    onClick={() => navigate(`${TUTOR_SERVICES_PATH}/${service.id}/edit`)}
                    aria-label={`Editar ${service.title}`}
                  >
                    Editar
                  </Button>
                </div>
              </CardContainer>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
};
