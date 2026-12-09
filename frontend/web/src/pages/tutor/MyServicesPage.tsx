import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatPriceCents } from '@/features/catalog/model/buildSearchParams';
import {
  useMyServicesQuery,
  useToggleActiveMutation,
} from '@/features/tutor-services/hooks/useTutorServices';
import type { TutorServiceResponse, TutorServicesPort } from '@/ports';
import { AlertBanner, Badge, Button, CardContainer, Input, Spinner } from '@/shared/ui';

export interface MyServicesPageProps {
  /** Overrides the data source (tests, Storybook). Defaults to the mock adapter. */
  readonly port?: TutorServicesPort;
}

type Filter = 'ALL' | 'PUBLISHED' | 'HIDDEN';

export const TUTOR_SERVICES_PATH = '/tutor/services';

function matches(service: TutorServiceResponse, filter: Filter, text: string): boolean {
  if (filter === 'PUBLISHED' && !service.active) return false;
  if (filter === 'HIDDEN' && service.active) return false;
  const needle = text.trim().toLowerCase();
  return !needle || `${service.title} ${service.subject}`.toLowerCase().includes(needle);
}

/** "Mis servicios" (Figma): the tutor's services with search, status filter and publish toggle. */
export const MyServicesPage: React.FC<MyServicesPageProps> = ({ port }) => {
  const navigate = useNavigate();
  const query = useMyServicesQuery(port);
  const toggle = useToggleActiveMutation(port);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [text, setText] = useState('');

  const services = useMemo(() => query.data ?? [], [query.data]);
  const published = services.filter((s) => s.active).length;
  const visible = services.filter((s) => matches(s, filter, text));

  const tabs: ReadonlyArray<{ value: Filter; label: string }> = [
    { value: 'ALL', label: `Todos (${services.length})` },
    { value: 'PUBLISHED', label: `Publicados (${published})` },
    { value: 'HIDDEN', label: `Ocultos (${services.length - published})` },
  ];

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 px-4 py-6">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-noche">Mis servicios</h1>
          <p className="font-sans text-sm text-slate-600">
            Publica, edita u oculta tus tutorías. Sin precio, el servicio es gratuito.
          </p>
        </div>
        <Button size="sm" variant="primary" onClick={() => navigate(`${TUTOR_SERVICES_PATH}/new`)}>
          Nuevo servicio
        </Button>
      </header>

      <Input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Buscar en mis servicios"
        aria-label="Buscar en mis servicios"
      />

      <div role="group" aria-label="Estado del servicio" className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            aria-pressed={filter === tab.value}
            onClick={() => setFilter(tab.value)}
            className={[
              'rounded-full border px-3.5 py-1.5 font-sans text-xs font-semibold transition-colors',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-cielo',
              filter === tab.value
                ? 'border-indigo bg-indigo text-white'
                : 'border-mentor-border bg-white text-noche hover:bg-hielo',
            ].join(' ')}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {toggle.isError && (
        <AlertBanner variant="error" message="No se pudo actualizar el servicio. Inténtalo de nuevo." />
      )}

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
                  <Badge variant={service.active ? 'confirmed' : 'neutral'}>
                    {service.active ? 'Publicado' : 'Oculto'}
                  </Badge>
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
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`${TUTOR_SERVICES_PATH}/${service.id}/edit`)}
                    aria-label={`Editar ${service.title}`}
                  >
                    Editar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={toggle.isPending}
                    onClick={() => toggle.mutate({ serviceId: service.id, active: !service.active })}
                    aria-label={`${service.active ? 'Ocultar' : 'Publicar'} ${service.title}`}
                  >
                    {service.active ? 'Ocultar' : 'Publicar'}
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
