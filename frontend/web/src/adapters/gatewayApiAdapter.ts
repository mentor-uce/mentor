import type { GatewayHelloStatus, GatewayPort } from '@/ports';
import {
  buildApiRequestConfig,
  httpClient,
  type HelloResponseDto,
} from '@/services/api';

/**
 * Infrastructure adapter implementing `GatewayPort` via the shared `httpClient`
 * targeting the API Gateway `/api/v1` base URL.
 */
export class GatewayApiAdapter implements GatewayPort {
  /**
   * Calls `GET /api/v1/hello` (`HelloController#hello`) with optional `AbortSignal`
   * cancellation support and maps the OpenAPI DTO into `GatewayHelloStatus`.
   */
  async checkHello(signal?: AbortSignal): Promise<GatewayHelloStatus> {
    const response = await httpClient.get<HelloResponseDto>(
      '/hello',
      buildApiRequestConfig({ signal }),
    );

    return {
      reachable: true,
      message: response.data.message,
      checkedAt: new Date().toISOString(),
    };
  }
}

/** Default singleton adapter instance for gateway connectivity checks. */
export const gatewayApiAdapter: GatewayPort = new GatewayApiAdapter();
