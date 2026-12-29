/**
 * Infrastructure adapters barrel file (Hexagonal Architecture).
 * Adapters implement `src/ports` contracts using concrete transport clients.
 */
export { CatalogApiAdapter, catalogApiAdapter } from './catalogApiAdapter';
export {
  ServiceDetailApiAdapter,
  serviceDetailApiAdapter,
  ServicesApiAdapter,
  servicesApiAdapter,
} from './servicesApiAdapter';
export {
  ServiceDetailMockAdapter,
  serviceDetailMockAdapter,
  ServicesMockAdapter,
  servicesMockAdapter,
} from './servicesMockAdapter';
export {
  PublicSettingsMockAdapter,
  publicSettingsMockAdapter,
  TutorServicesMockAdapter,
  tutorServicesMockAdapter,
} from './tutorServicesMockAdapter';
export {
  PublicSettingsApiAdapter,
  publicSettingsApiAdapter,
  TutorServicesApiAdapter,
  tutorServicesApiAdapter,
} from './tutorServicesApiAdapter';
export { GatewayApiAdapter, gatewayApiAdapter } from './gatewayApiAdapter';
export {
  SocketIoRealtimeAdapter,
  setRealtimeTokenProvider,
  socketIoRealtimeAdapter,
} from './socketIoRealtimeAdapter';
export type { MentorTypedSocket, SocketFactory } from './socketIoRealtimeAdapter';
export { TutorScheduleApiAdapter, tutorScheduleApiAdapter } from './tutorScheduleApiAdapter';
export {
  TutorScheduleMockAdapter,
  buildMockSlots,
  tutorScheduleMockAdapter,
} from './tutorScheduleMockAdapter';
export { BookingsApiAdapter, bookingsApiAdapter } from './bookingsApiAdapter';
export { VideoRoomApiAdapter, videoRoomApiAdapter } from './videoRoomApiAdapter';
export { BookingsMockAdapter, bookingsMockAdapter } from './bookingsMockAdapter';