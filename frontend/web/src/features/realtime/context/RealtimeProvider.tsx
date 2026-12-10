import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
} from 'react';
import { socketIoRealtimeAdapter } from '@/adapters';
import { useAuth } from '@/features/identity';
import type { RealtimeConnectionState, RealtimePort } from '@/ports';
import type { MentorServerToClientEvents } from '@/services/realtime';
import {
  type PingCheckStatus,
  type RealtimePingOptions,
  type RealtimePingResult,
  useRealtimePingCheck,
} from '../hooks/useRealtimePingCheck';
import {
  useRealtimeBusinessSync,
  useRealtimeConnectionState,
} from '../hooks/useRealtimeSubscriptions';

export interface RealtimeContextValue {
  readonly connectionState: RealtimeConnectionState;
  readonly connect: () => Promise<void>;
  readonly disconnect: () => void;
  readonly refreshAuth: () => Promise<void>;
  readonly subscribe: <K extends keyof MentorServerToClientEvents>(
    event: K,
    listener: MentorServerToClientEvents[K],
  ) => () => void;
  readonly pingStatus: PingCheckStatus;
  readonly pingResult: RealtimePingResult | null;
  readonly pingError: string | null;
  readonly runPingCheck: (
    options?: RealtimePingOptions,
  ) => Promise<RealtimePingResult | null>;
  readonly resetPingCheck: () => void;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

export interface RealtimeProviderProps {
  children: React.ReactNode;
  port?: RealtimePort;
}

/**
 * RealtimeProvider
 *
 * Manages the authenticated Socket.IO `/mentor` lifecycle synchronized with
 * `AuthProvider`: connects when authenticated, disconnects cleanly on logout or
 * session expiration, coordinates TanStack Query invalidation, and exposes
 * `useRealtime()` to UI components without coupling them to `socket.io-client`.
 */
export const RealtimeProvider: React.FC<RealtimeProviderProps> = ({
  children,
  port = socketIoRealtimeAdapter,
}) => {
  const { isAuthenticated } = useAuth();
  const connectionState = useRealtimeConnectionState(port);
  const {
    status: pingStatus,
    result: pingResult,
    error: pingError,
    runPingCheck,
    reset: resetPingCheck,
  } = useRealtimePingCheck(port);

  useRealtimeBusinessSync(port, isAuthenticated);

  useEffect(() => {
    if (isAuthenticated) {
      void port.connect();
    } else {
      port.disconnect();
      resetPingCheck();
    }
  }, [isAuthenticated, port, resetPingCheck]);

  const connect = useCallback(() => port.connect(), [port]);
  const disconnect = useCallback(() => port.disconnect(), [port]);
  const refreshAuth = useCallback(() => port.refreshAuth(), [port]);

  const subscribe = useCallback(
    <K extends keyof MentorServerToClientEvents>(
      event: K,
      listener: MentorServerToClientEvents[K],
    ) => port.onEvent(event, listener),
    [port],
  );

  const value = useMemo<RealtimeContextValue>(
    () => ({
      connectionState,
      connect,
      disconnect,
      refreshAuth,
      subscribe,
      pingStatus,
      pingResult,
      pingError,
      runPingCheck,
      resetPingCheck,
    }),
    [
      connectionState,
      connect,
      disconnect,
      refreshAuth,
      subscribe,
      pingStatus,
      pingResult,
      pingError,
      runPingCheck,
      resetPingCheck,
    ],
  );

  return (
    <RealtimeContext.Provider value={value}>
      {children}
    </RealtimeContext.Provider>
  );
};

/**
 * Hook providing access to real-time Socket.IO connection state, typed event
 * subscriptions, and controlled `ping-pong` diagnostics.
 */
export function useRealtime(): RealtimeContextValue {
  const context = useContext(RealtimeContext);
  if (!context) {
    throw new Error('useRealtime must be used within a RealtimeProvider.');
  }
  return context;
}
