import type { GatewayHelloStatus, GatewayPort } from '@/ports';
import { apiClient, type HelloResponseDto } from '@/services/api';

/**
 * Infrastructure adapter implementing `GatewayPort` via the shared `apiClient`
 * targeting the API Gateway `/api/v1` base URL.
 */
export class GatewayApiAdapter implements GatewayPort {
  /**
   * Calls `GET /api/v1/hello` (`HelloController#hello`) and maps the OpenAPI DTO
   * into the application-level `GatewayHelloStatus` model.
   */
  async checkHello(signal?: AbortSignal): Promise<GatewayHelloStatus> {
    const response = await apiClient.get<HelloResponseDto>('/hello', {
      signal,
    });

    return {
      reachable: true,
      message: response.data.message,
      checkedAt: new Date().toISOString(),
    };
  }
}

/** Default singleton adapter instance for gateway connectivity checks. */
export const gatewayApiAdapter: GatewayPort = new GatewayApiAdapter();
