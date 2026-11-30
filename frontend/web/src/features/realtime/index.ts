/**
 * Real-time Socket.IO feature provider, hooks, and diagnostic components (MEN-31).
 */
export { RealtimeStatusCard } from './components/RealtimeStatusCard';
export { RealtimeProvider, useRealtime } from './context/RealtimeProvider';
export type {
  RealtimeContextValue,
  RealtimeProviderProps,
} from './context/RealtimeProvider';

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
