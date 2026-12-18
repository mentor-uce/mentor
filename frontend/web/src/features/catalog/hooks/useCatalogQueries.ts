import { useQuery } from '@tanstack/react-query';
import { catalogApiAdapter } from '@/adapters';
import type { CatalogCategory, CatalogPort, CatalogSubject } from '@/ports';
import { ApiGatewayError, isRetryableGatewayError } from '@/services/api';

/** Centralized TanStack Query cache keys for the Catalog bounded context. */
export const catalogQueryKeys = {
  all: ['catalog'] as const,
  subjects: () => [...catalogQueryKeys.all, 'subjects'] as const,
  categories: () => [...catalogQueryKeys.all, 'categories'] as const,
};

export interface CatalogErrorFeedback {
  readonly kind:
    | 'empty'
    | 'validation'
    | 'unauthorized'
    | 'unavailable'
    | 'network'
    | 'server';
  readonly message: string;
  readonly validationDetails?: ApiGatewayError['validationDetails'];
}

/**
 * Maps `ApiGatewayError` instances from catalog queries into structured UI
 * feedback categories covering validation (`400`/`422`), unauthorized (`401`/`403`),
 * unavailable (`503`), network/timeout, and unexpected server errors (`500`).
 */
export function mapCatalogErrorToFeedback(
  error: ApiGatewayError,
): CatalogErrorFeedback {
  if (error.statusCode === 400 || error.statusCode === 422) {
    return {
      kind: 'validation',
      message: error.message,
      validationDetails: error.validationDetails,
    };
  }

  if (error.statusCode === 401 || error.statusCode === 403) {
    return {
      kind: 'unauthorized',
      message: error.message,
    };
  }

  if (error.statusCode === 503) {
    return {
      kind: 'unavailable',
      message: error.message,
    };
  }

  if (error.isNetworkError || error.isTimeout) {
    return {
      kind: 'network',
      message: error.message,
    };
  }

  return {
    kind: 'server',
    message: error.message,
  };
}

/**
 * Fetches public academic subjects (`GET /api/v1/catalog/subjects`) via `CatalogPort`
 * with `AbortSignal` cancellation and clean empty-array (`[]`) handling.
 */
export function useCatalogSubjectsQuery(
  enabled = true,
  port: CatalogPort = catalogApiAdapter,
) {
  return useQuery<CatalogSubject[], ApiGatewayError>({
    queryKey: catalogQueryKeys.subjects(),
    queryFn: ({ signal }) => port.listSubjects(signal),
    enabled,
    retry: isRetryableGatewayError,
  });
}

/**
 * Fetches public academic categories (`GET /api/v1/catalog/categories`) via `CatalogPort`
 * with `AbortSignal` cancellation and clean empty-array (`[]`) handling.
 */
export function useCatalogCategoriesQuery(
  enabled = true,
  port: CatalogPort = catalogApiAdapter,
) {
  return useQuery<CatalogCategory[], ApiGatewayError>({
    queryKey: catalogQueryKeys.categories(),
    queryFn: ({ signal }) => port.listCategories(signal),
    enabled,
    retry: isRetryableGatewayError,
  });
}
