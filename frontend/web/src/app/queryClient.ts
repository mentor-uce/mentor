import { QueryClient } from '@tanstack/react-query';

/**
 * Shared TanStack Query client configured for the Mentor Web SPA (MEN-27).
 * Uses conservative defaults to minimize redundant API Gateway requests while
 * keeping cached server state fresh for 60 seconds.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
