/**
 * Real-time Socket.IO feature hooks and ping-pong connectivity helpers (MEN-31).
 */
export {
  checkRealtimePingPong,
  useRealtimePingCheck,
} from './hooks/useRealtimePingCheck';
export type {
  PingCheckStatus,
  RealtimePingOptions,
  RealtimePingResult,
} from './hooks/useRealtimePingCheck';

export {
  useChatMessagesSubscription,
  useNotificationsSubscription,
  usePaymentNotificationsSubscription,
  useRealtimeBusinessSync,
  useRealtimeConnectionState,
  useRealtimeEvent,
  useReservationUpdatesSubscription,
  useUserPresenceSubscription,
} from './hooks/useRealtimeSubscriptions';
