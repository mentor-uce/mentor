import React, { useState } from 'react';
import { ServiceCard } from '@/features/catalog/components/ServiceCard';
import { SearchBox, ServiceFilters } from '@/features/catalog/components/ServiceFilters';
import {
  useServiceSearchQuery,
  useServiceSubjectsQuery,
} from '@/features/catalog/hooks/useServiceSearchQuery';
import type { ServicesPort, ServiceSearchFilters } from '@/ports';
import { AlertBanner, Button, Spinner } from '@/shared/ui';

const PAGE_SIZE = 6;

const SORT_OPTIONS = [
  { value: 'ratingAverage,desc', label: 'Mejor calificación' },
  { value: 'sessionPriceCents,asc', label: 'Menor precio' },
  { value: 'createdAt,desc', label: 'Más recientes' },
] as const;

const BASE_FILTERS: ServiceSearchFilters = {
  sort: 'ratingAverage,desc',
  page: 0,
  size: PAGE_SIZE,
};

/** Counts the active filter groups (subject, modality, period, price, rating). */
function countActiveFilters(f: ServiceSearchFilters): number {
  return [f.subjectId, f.modality, f.period, f.price, f.minRating].filter((v) => v !== undefined).length;
}

export interface ServiceSearchPageProps {
  /** Overrides the data source (tests, Storybook). Defaults to the mock adapter. */
  readonly port?: ServicesPort;
  /** Reference time for "Hoy"/"Mañana" labels (tests). */
  readonly now?: Date;
}

/**
 * Tutoring search page (MEN-112), following the Figma "E · Buscar tutorías" frame:
 * search box, filters card (apply / clear), sorted results grid and pagination.
 * Loading, empty and error states are handled explicitly.
 */
export const ServiceSearchPage: React.FC<ServiceSearchPageProps> = ({ port, now }) => {
  /** Filters being edited in the panel; only "Aplicar filtros" commits them. */
  const [draft, setDraft] = useState<ServiceSearchFilters>(BASE_FILTERS);
  const [applied, setApplied] = useState<ServiceSearchFilters>(BASE_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const search = useServiceSearchQuery(applied, port);
  const subjects = useServiceSubjectsQuery(port);
  const data = search.data;
  const activeCount = countActiveFilters(applied);

  const apply = () => {
    setApplied({ ...draft, q: applied.q, sort: applied.sort, page: 0 });
    setFiltersOpen(false);
  };
  const clear = () => {
    const cleared = { ...BASE_FILTERS, q: applied.q, sort: applied.sort };
    setDraft(cleared);
    setApplied(cleared);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col gap-4 tablet:flex-row tablet:items-start tablet:justify-between">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-bold text-noche tablet:text-3xl">
            Buscar tutorías
          </h1>
          <p className="font-sans text-sm text-slate-600">
            Filtra por materia, modalidad, horario, precio y calificación. Solo ves servicios con
            espacios libres.
          </p>
        </div>
        <div className="flex items-center gap-2 tablet:w-80">
          <div className="flex-1">
            <SearchBox
              value={applied.q ?? ''}
              onChange={(q) => setApplied({ ...applied, q, page: 0 })}
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            aria-label={`Filtros (${activeCount} activos)`}
            aria-expanded={filtersOpen}
            className="tablet:hidden"
            onClick={() => setFiltersOpen((v) => !v)}
          >
            {activeCount}
          </Button>
        </div>
      </header>

      <div className="grid gap-6 tablet:grid-cols-[260px_1fr]">
        <aside className={`${filtersOpen ? 'block' : 'hidden'} tablet:block`}>
          <ServiceFilters
            filters={draft}
            subjects={subjects.data ?? []}
            onChange={setDraft}
            onApply={apply}
            onClear={clear}
          />
        </aside>

        <section aria-live="polite" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-heading text-sm font-bold text-noche">
              {data
                ? `Mostrando ${data.totalElements} ${data.totalElements === 1 ? 'tutoría' : 'tutorías'} con espacios libres`
                : 'Buscando tutorías…'}
            </p>
            <label className="flex items-center gap-2 font-sans text-xs font-semibold text-indigo">
              Ordenar:
              <select
                aria-label="Ordenar por"
                value={applied.sort}
                onChange={(e) => setApplied({ ...applied, sort: e.target.value, page: 0 })}
                className="rounded-input border border-mentor-border bg-white px-2 py-1.5 font-sans text-xs font-semibold text-indigo"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {search.isLoading && (
            <div className="flex justify-center py-16" role="status">
              <Spinner />
              <span className="sr-only">Cargando tutorías</span>
            </div>
          )}

          {search.isError && (
            <AlertBanner
              variant="error"
              title="No pudimos cargar las tutorías"
              message="Revisa tu conexión e inténtalo de nuevo."
              action={
                <Button size="sm" variant="outline" onClick={() => void search.refetch()}>
                  Reintentar
                </Button>
              }
            />
          )}

          {data && data.content.length === 0 && (
            <div className="space-y-3 rounded-2xl border border-mentor-border bg-white p-8 text-center">
              <h2 className="font-heading text-lg font-bold text-noche">
                No encontramos tutorías
              </h2>
              <p className="font-sans text-sm text-slate-600">
                Prueba con otros filtros o una búsqueda distinta.
              </p>
              <Button variant="outline" size="sm" onClick={clear}>
                Limpiar filtros
              </Button>
            </div>
          )}

          {data && data.content.length > 0 && (
            <>
              <ul className="grid gap-4 tablet:grid-cols-2">
                {data.content.map((s) => (
                  <li key={s.id}>
                    <ServiceCard service={s} now={now} />
                  </li>
                ))}
              </ul>
              {data.totalPages > 1 && (
                <nav aria-label="Paginación" className="flex items-center justify-between">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={data.page === 0}
                    onClick={() => setApplied({ ...applied, page: data.page - 1 })}
                  >
                    Anterior
                  </Button>
                  <span className="font-sans text-sm text-slate-600">
                    Página {data.page + 1} de {data.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={data.page + 1 >= data.totalPages}
                    onClick={() => setApplied({ ...applied, page: data.page + 1 })}
                  >
                    Siguiente
                  </Button>
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
};
