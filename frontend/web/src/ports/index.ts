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
export { ServiceNotFoundError } from './servicesPort';
export type {
  Page,
  ScheduleResponse,
  ServiceDetailPort,
  ServiceModality,
  ServiceResponse,
  ServiceSearchFilters,
  ServicesPort,
  ServiceTutorSummary,
} from './servicesPort';
export type {
  PublicSettings,
  PublicSettingsPort,
  ServiceFormValues,
  ServiceStatus,
  TutorServiceResponse,
  TutorServicesPort,
} from './tutorServicesPort';
export { SlotOverlapError, SlotReservedError } from './tutorSchedulePort';
export type {
  NewSlotValues,
  TutorSchedulePort,
  TutorSlot,
  TutorSlotStatus,
} from './tutorSchedulePort';
export { VideoRoomError } from './videoRoomPort';
export type {
  VideoRoomErrorReason,
  VideoRoomPort,
  VideoRoomResponse,
} from './videoRoomPort';
export {
  DuplicateBookingError,
  InvalidBookingTransitionError,
  SlotTakenError,
} from './bookingsPort';
export type {
  BookingResponse,
  BookingRole,
  BookingsPort,
  BookingStatus,
  CancelBookingPayload,
  CreateBookingOptions,
  CreateBookingPayload,
  ListMyBookingsParams,
  RejectBookingPayload,
} from './bookingsPort';
