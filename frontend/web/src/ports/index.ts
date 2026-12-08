/**
 * Application ports barrel file (Hexagonal Architecture).
 * UI and feature contexts depend exclusively on these interfaces.
 */
export type {
  CatalogCategory,
  CatalogPort,
  CatalogSubject,
} from './catalogPort';
export type { GatewayHelloStatus, GatewayPort } from './gatewayPort';
export type {
  RealtimeConnectionState,
  RealtimeConnectionStatus,
  RealtimePort,
  RealtimeTokenProvider,
} from './realtimePort';
export type {
  Page,
  ServiceModality,
  ServiceResponse,
  ServiceSearchFilters,
  ServicesPort,
  ServiceTutorSummary,
} from './servicesPort';
