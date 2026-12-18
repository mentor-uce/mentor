import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { socketIoRealtimeAdapter } from '@/adapters';
import { sanitizeSensitiveText } from '@/features/identity/utils/logSanitizer';
import type { RealtimeConnectionState, RealtimePort } from '@/ports';
import type {
  ChatMessagePayload,
  MentorServerToClientEvents,
  NotificationEventPayload,
  PaymentEventPayload,
  PresenceEventPayload,
  ReservationEventPayload,
} from '@/services/realtime';
import { useAppStore } from '@/store';
import { queryKeys } from '@/app/queryKeys';

/**
 * Subscribes to `RealtimePort` connection state changes and automatically
 * unsubscribes on component unmount.
 */
export function useRealtimeConnectionState(
  port: RealtimePort = socketIoRealtimeAdapter,
): RealtimeConnectionState {
  const [connectionState, setConnectionState] =
    useState<RealtimeConnectionState>(() => port.getState());

  useEffect(() => {
    const unsubscribe = port.onStateChange(setConnectionState);
    return unsubscribe;
  }, [port]);

  return connectionState;
}

/**
 * Generic typed Socket.IO event subscription hook (`on` / `off`) that cleans up
 * its listener automatically on component unmount without stale closures.
 */
export function useRealtimeEvent<K extends keyof MentorServerToClientEvents>(
  event: K,
  handler: MentorServerToClientEvents[K],
  port: RealtimePort = socketIoRealtimeAdapter,
  enabled = true,
): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const listener = ((...args: Parameters<MentorServerToClientEvents[K]>) => {
      (
        handlerRef.current as (
          ...innerArgs: Parameters<MentorServerToClientEvents[K]>
        ) => void
      )(...args);
    }) as MentorServerToClientEvents[K];

    const unsubscribe = port.onEvent(event, listener);
    return () => {
      unsubscribe();
    };
  }, [enabled, event, port]);
}

export function useChatMessagesSubscription(
  onMessage: (payload: ChatMessagePayload) => void,
  port: RealtimePort = socketIoRealtimeAdapter,
  enabled = true,
): void {
  useRealtimeEvent('chat:message', onMessage, port, enabled);
}

export function useNotificationsSubscription(
  onNotification: (payload: NotificationEventPayload) => void,
  port: RealtimePort = socketIoRealtimeAdapter,
  enabled = true,
): void {
  useRealtimeEvent('notifications:new', onNotification, port, enabled);
}

export function useReservationUpdatesSubscription(
  onReservationUpdate: (payload: ReservationEventPayload) => void,
  port: RealtimePort = socketIoRealtimeAdapter,
  enabled = true,
): void {
  useRealtimeEvent('reservations:updated', onReservationUpdate, port, enabled);
}

export function usePaymentNotificationsSubscription(
  onPaymentUpdate: (payload: PaymentEventPayload) => void,
  port: RealtimePort = socketIoRealtimeAdapter,
  enabled = true,
): void {
  useRealtimeEvent('payments:updated', onPaymentUpdate, port, enabled);
}

export function useUserPresenceSubscription(
  onPresenceChange: (payload: PresenceEventPayload) => void,
  port: RealtimePort = socketIoRealtimeAdapter,
  enabled = true,
): void {
  useRealtimeEvent('presence:changed', onPresenceChange, port, enabled);
}

/**
 * Coordinates domain Socket.IO events (`notifications:new`, `reservations:updated`,
 * `payments:updated`) with TanStack Query invalidation so REST endpoints remain
 * the authoritative source of truth. Automatically unsubscribes on unmount.
 */
export function useRealtimeBusinessSync(
  port: RealtimePort = socketIoRealtimeAdapter,
  enabled = true,
): void {
  const queryClient = useQueryClient();
  const addNotification = useAppStore((state) => state.addNotification);

  useNotificationsSubscription(
    (payload) => {
      addNotification({
        type: payload.type,
        title: sanitizeSensitiveText(payload.title),
        message: sanitizeSensitiveText(payload.message),
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.realtime.notifications });
    },
    port,
    enabled,
  );

  useReservationUpdatesSubscription(
    () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.realtime.reservations });
      void queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all });
    },
    port,
    enabled,
  );

  usePaymentNotificationsSubscription(
    () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.realtime.payments });
    },
    port,
    enabled,
  );
}
