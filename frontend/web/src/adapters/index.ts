/**
 * Infrastructure adapters barrel file (Hexagonal Architecture).
 * Adapters implement `src/ports` contracts using concrete transport clients.
 */
export { CatalogApiAdapter, catalogApiAdapter } from './catalogApiAdapter';
export { ServicesMockAdapter, servicesMockAdapter } from './servicesMockAdapter';
export { GatewayApiAdapter, gatewayApiAdapter } from './gatewayApiAdapter';
export {
  SocketIoRealtimeAdapter,
  setRealtimeTokenProvider,
  socketIoRealtimeAdapter,
} from './socketIoRealtimeAdapter';
export type { MentorTypedSocket, SocketFactory } from './socketIoRealtimeAdapter';
