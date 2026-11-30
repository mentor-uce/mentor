import React from 'react';
import { useGatewayHelloQuery } from '@/features/gateway';
import {
  AlertBanner,
  Badge,
  Button,
  CardContainer,
  Spinner,
} from '@/shared/ui';
import {
  mapCatalogErrorToFeedback,
  useCatalogCategoriesQuery,
  useCatalogSubjectsQuery,
} from '../hooks/useCatalogQueries';

/**
 * GatewayCatalogStatusPanel
 *
 * Displays live API Gateway connectivity (`GET /api/v1/hello`) and public
 * academic catalog data (`GET /api/v1/catalog/categories` and
 * `GET /api/v1/catalog/subjects`) via TanStack Query hooks backed by
 * Hexagonal Architecture ports and adapters (no direct HTTP calls in UI).
 */
export const GatewayCatalogStatusPanel: React.FC = () => {
  const helloQuery = useGatewayHelloQuery();
  const categoriesQuery = useCatalogCategoriesQuery();
  const subjectsQuery = useCatalogSubjectsQuery();

  const categories = categoriesQuery.data ?? [];
  const subjects = subjectsQuery.data ?? [];

  const categoriesFeedback = categoriesQuery.error
    ? mapCatalogErrorToFeedback(categoriesQuery.error)
    : null;
  const subjectsFeedback = subjectsQuery.error
    ? mapCatalogErrorToFeedback(subjectsQuery.error)
    : null;

  return (
    <section
      aria-label="Estado del API Gateway y catálogo académico"
      className="space-y-6"
    >
      {/* API Gateway Connectivity Card */}
      <CardContainer variant="elevated" className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-heading text-lg font-bold text-noche">
              Conectividad con API Gateway
            </h2>
            <p className="font-sans text-xs text-slate-500">
              Verificación en tiempo real del endpoint público{' '}
              <code>/api/v1/hello</code>
            </p>
          </div>

          <div className="flex items-center gap-2">
            {helloQuery.isLoading ? (
              <Badge variant="info">Verificando...</Badge>
            ) : helloQuery.isError ? (
              <Badge variant="error">Sin conexión</Badge>
            ) : (
              <Badge variant="confirmed" showDot>
                Conectado
              </Badge>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={helloQuery.isFetching}
              onClick={() => void helloQuery.refetch()}
            >
              {helloQuery.isFetching ? 'Actualizando...' : 'Verificar'}
            </Button>
          </div>
        </div>

        {helloQuery.isLoading && (
          <div className="flex items-center gap-3 py-2">
            <Spinner size="sm" label="Verificando conectividad con el API Gateway..." />
            <span className="font-sans text-sm text-slate-600">
              Conectando con el API Gateway...
            </span>
          </div>
        )}

        {helloQuery.isError && (
          <AlertBanner
            variant="warning"
            title="API Gateway no disponible"
            message={helloQuery.error.message}
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void helloQuery.refetch()}
              >
                Reintentar conexión
              </Button>
            }
          />
        )}

        {helloQuery.isSuccess && (
          <AlertBanner
            variant="success"
            title="Respuesta del API Gateway"
            message={helloQuery.data.message}
          />
        )}
      </CardContainer>

      {/* Public Academic Catalog Grid */}
      <div className="grid grid-cols-1 tablet:grid-cols-2 gap-6">
        {/* Categories Card */}
        <CardContainer variant="elevated" className="p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading text-base font-bold text-noche">
              Categorías académicas
            </h3>
            <Badge variant="neutral">{categories.length}</Badge>
          </div>

          {categoriesQuery.isLoading ? (
            <div className="flex items-center gap-3 py-4">
              <Spinner size="sm" label="Cargando categorías..." />
              <span className="font-sans text-sm text-slate-600">
                Cargando categorías...
              </span>
            </div>
          ) : categoriesFeedback ? (
            <AlertBanner
              variant={
                categoriesFeedback.kind === 'unavailable' ||
                categoriesFeedback.kind === 'network'
                  ? 'warning'
                  : 'error'
              }
              title="No se pudieron cargar las categorías"
              message={categoriesFeedback.message}
              action={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void categoriesQuery.refetch()}
                >
                  Reintentar
                </Button>
              }
            />
          ) : categories.length === 0 ? (
            <AlertBanner
              variant="info"
              title="Catálogo vacío"
              message="No hay categorías académicas disponibles en este momento."
            />
          ) : (
            <div className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <Badge key={category.id} variant="info">
                  {category.name}
                </Badge>
              ))}
            </div>
          )}
        </CardContainer>

        {/* Subjects Card */}
        <CardContainer variant="elevated" className="p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading text-base font-bold text-noche">
              Asignaturas disponibles
            </h3>
            <Badge variant="neutral">{subjects.length}</Badge>
          </div>

          {subjectsQuery.isLoading ? (
            <div className="flex items-center gap-3 py-4">
              <Spinner size="sm" label="Cargando asignaturas..." />
              <span className="font-sans text-sm text-slate-600">
                Cargando asignaturas...
              </span>
            </div>
          ) : subjectsFeedback ? (
            <AlertBanner
              variant={
                subjectsFeedback.kind === 'unavailable' ||
                subjectsFeedback.kind === 'network'
                  ? 'warning'
                  : 'error'
              }
              title="No se pudieron cargar las asignaturas"
              message={subjectsFeedback.message}
              action={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void subjectsQuery.refetch()}
                >
                  Reintentar
                </Button>
              }
            />
          ) : subjects.length === 0 ? (
            <AlertBanner
              variant="info"
              title="Catálogo vacío"
              message="No hay asignaturas registradas en el catálogo todavía."
            />
          ) : (
            <ul className="divide-y divide-mentor-border">
              {subjects.map((subject) => (
                <li
                  key={subject.id}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate font-sans text-sm font-medium text-noche">
                      {subject.name}
                    </p>
                    {subject.categoryName && (
                      <p className="truncate font-sans text-xs text-slate-500">
                        {subject.categoryName}
                      </p>
                    )}
                  </div>
                  {subject.code && (
                    <Badge variant="neutral">{subject.code}</Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContainer>
      </div>
    </section>
  );
};
