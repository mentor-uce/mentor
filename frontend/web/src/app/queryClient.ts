import { QueryClient } from '@tanstack/react-query';
import { ServiceNotFoundError } from '@/ports';
import { normalizeApiError } from '@/services/api';

/**
 * Default retry predicate for queries (MEN-175):
 * - Never retries client errors (`4xx`, e.g. 400, 401, 403, 404, 409, 422),
 *   `ServiceNotFoundError`, or cancelled requests.
 * - Allows a single retry (`failureCount < 1`) for transient `5xx` or network errors.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1) return false;
  if (error instanceof ServiceNotFoundError) return false;

  const normalized = normalizeApiError(error);
  if (normalized.isAborted) return false;
  if (normalized.statusCode >= 400 && normalized.statusCode < 500) {
    return false;
  }

  return true;
}

/**
 * Shared TanStack Query client configured for the Mentor Web SPA (MEN-27 / MEN-175).
 * Keeps server state fresh for 60 seconds and disables automatic retries on `4xx` errors
 * and mutations.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: shouldRetryQuery,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: false,
    },
  },
});

