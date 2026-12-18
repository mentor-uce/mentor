/**
 * Application-level gateway connectivity status returned by `GatewayPort`.
 * Kept decoupled from OpenAPI transport DTOs and Axios internals.
 */
export interface GatewayHelloStatus {
  readonly reachable: true;
  readonly message: string;
  readonly checkedAt: string;
}

/**
 * Outbound port for verifying API Gateway REST connectivity from application
 * services and UI hooks without coupling to HTTP client implementations.
 */
export interface GatewayPort {
  checkHello(signal?: AbortSignal): Promise<GatewayHelloStatus>;
}
