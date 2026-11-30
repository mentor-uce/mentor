/**
 * Infrastructure adapters barrel file (Hexagonal Architecture).
 * Adapters implement `src/ports` contracts using concrete transport clients.
 */
export { CatalogApiAdapter, catalogApiAdapter } from './catalogApiAdapter';
export { GatewayApiAdapter, gatewayApiAdapter } from './gatewayApiAdapter';
