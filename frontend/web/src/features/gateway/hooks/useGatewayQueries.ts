import { useQuery } from '@tanstack/react-query';
import { gatewayApiAdapter } from '@/adapters';
import { queryKeys } from '@/app/queryKeys';
import type { GatewayHelloStatus, GatewayPort } from '@/ports';
import { ApiGatewayError, isRetryableGatewayError } from '@/services/api';

/** Centralized TanStack Query cache keys for API Gateway connectivity checks. */
export const gatewayQueryKeys = queryKeys.gateway;
/**
 * Verifies API Gateway connectivity against `GET /api/v1/hello` (`HelloController#hello`)
 * through `GatewayPort` with automatic `AbortSignal` cancellation.
 */
export function useGatewayHelloQuery(
  enabled = true,
  port: GatewayPort = gatewayApiAdapter,
) {
  return useQuery<GatewayHelloStatus, ApiGatewayError>({
    queryKey: gatewayQueryKeys.hello(),
    queryFn: ({ signal }) => port.checkHello(signal),
    enabled,
    retry: isRetryableGatewayError,
  });
}
