import React from 'react';
import { useGatewayHelloQuery } from '@/features/gateway';
import {
  AlertBanner,
  Badge,
  Button,
  CardContainer,
  Spinner,
} from '@/shared/ui';

/**
 * GatewayCatalogStatusPanel
 *
 * Displays live API Gateway connectivity (`GET /api/v1/hello`) via a TanStack Query hook
 * backed by Hexagonal Architecture ports and adapters (no direct HTTP calls in UI).
 *
 * The academic catalog cards (`/catalog/categories`, `/catalog/subjects`) were removed from the
 * dashboard: the backend does not expose those endpoints, so they always answered 404.
 */
export const GatewayCatalogStatusPanel: React.FC = () => {
  const helloQuery = useGatewayHelloQuery();
  return (
    <section
      aria-label="Estado del API Gateway"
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
    </section>
  );
};
