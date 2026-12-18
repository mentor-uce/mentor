// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  setRealtimeTokenProvider,
  SocketIoRealtimeAdapter,
  type MentorTypedSocket,
  type SocketFactory,
} from '@/adapters';
import { resolveRuntimeConfig } from '@/config';
import {
  checkRealtimePingPong,
  useChatMessagesSubscription,
  useNotificationsSubscription,
  usePaymentNotificationsSubscription,
  useReservationUpdatesSubscription,
  useUserPresenceSubscription,
} from '@/features/realtime';
import type {
  ChatMessagePayload,
  NotificationEventPayload,
  PaymentEventPayload,
  PresenceEventPayload,
  ReservationEventPayload,
} from '@/services/realtime';

const FAKE_JWT =
  'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTEiLCJleHAiOjQxMDI0NDQ4MDB9.sig123';

type Listener = (...args: unknown[]) => void;

class MockEventEmitter {
  private readonly listeners = new Map<string, Set<Listener>>();

  on(event: string, listener: Listener): this {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(listener);
    return this;
  }

  off(event: string, listener: Listener): this {
    this.listeners.get(event)?.delete(listener);
    return this;
  }

  trigger(event: string, ...args: unknown[]): void {
    for (const listener of this.listeners.get(event) ?? []) {
      listener(...args);
    }
  }

  listenerCount(event: string): number {
    return this.listeners.get(event)?.size ?? 0;
  }
}

interface MockSocketHandle {
  socket: MentorTypedSocket;
  emitter: MockEventEmitter;
  managerEmitter: MockEventEmitter;
  emitted: Array<{ event: string; args: unknown[] }>;
  setConnected: (next: boolean) => void;
}

function createMockSocket(): MockSocketHandle {
  const emitter = new MockEventEmitter();
  const managerEmitter = new MockEventEmitter();
  const emitted: Array<{ event: string; args: unknown[] }> = [];
  let isConnected = false;

  const socket = {
    get connected() {
      return isConnected;
    },
    io: {
      on: (event: string, fn: Listener) => {
        managerEmitter.on(event, fn);
      },
      off: (event: string, fn: Listener) => {
        managerEmitter.off(event, fn);
      },
    },
    on: (event: string, fn: Listener) => {
      emitter.on(event, fn);
      return socket;
    },
    off: (event: string, fn: Listener) => {
      emitter.off(event, fn);
      return socket;
    },
    emit: (event: string, ...args: unknown[]) => {
      emitted.push({ event, args });
      return socket;
    },
    connect: vi.fn(() => {
      isConnected = true;
      emitter.trigger('connect');
      return socket;
    }),
    disconnect: vi.fn(() => {
      isConnected = false;
      emitter.trigger('disconnect', 'io client disconnect');
      return socket;
    }),
  } as unknown as MentorTypedSocket;

  return {
    socket,
    emitter,
    managerEmitter,
    emitted,
    setConnected: (next: boolean) => {
      isConnected = next;
    },
  };
}

describe('Socket.IO Real-Time Client Integration (MEN-31)', () => {
  let mockHandle: MockSocketHandle;
  let capturedUri = '';
  let capturedOpts: Parameters<SocketFactory>[1];
  let adapter: SocketIoRealtimeAdapter;

  beforeEach(() => {
    window.localStorage?.clear?.();
    window.sessionStorage?.clear?.();
    mockHandle = createMockSocket();

    const factory: SocketFactory = (uri, opts) => {
      capturedUri = uri;
      capturedOpts = opts;
      return mockHandle.socket;
    };

    adapter = new SocketIoRealtimeAdapter(factory);
    setRealtimeTokenProvider(() => FAKE_JWT);
  });

  afterEach(() => {
    cleanup();
    adapter.disconnect();
    setRealtimeTokenProvider(null);
    vi.restoreAllMocks();
  });

  describe('Runtime configuration & /mentor namespace', () => {
    it('resolves socketOrigin and normalized socketPath from window.__MENTOR_CONFIG__ with local defaults', () => {
      const custom = resolveRuntimeConfig(
        {
          __MENTOR_CONFIG__: {
            socketOrigin: 'https://ws.mentor.uce.edu.ec/',
            socketPath: 'realtime/socket.io/',
          },
        },
        {},
      );
      expect(custom.socketOrigin).toBe('https://ws.mentor.uce.edu.ec');
      expect(custom.socketPath).toBe('/realtime/socket.io');

      const defaults = resolveRuntimeConfig({ __MENTOR_CONFIG__: {} }, {});
      expect(defaults.socketOrigin).toBe('http://localhost:9092');
      expect(defaults.socketPath).toBe('/socket.io');
    });

    it('connects to /mentor namespace using websocket transport and configured socketPath', async () => {
      await adapter.connect();

      expect(capturedUri).toMatch(/\/mentor$/);
      expect(capturedOpts?.path).toBe('/socket.io');
      expect(capturedOpts?.transports).toEqual(['websocket']);
      expect(capturedOpts?.autoConnect).toBe(false);
    });
  });

  describe('In-memory handshake authentication & clean logout disconnect', () => {
    it('provides access token from memory in Socket.IO auth callback without browser storage', async () => {
      await adapter.connect();

      expect(typeof capturedOpts?.auth).toBe('function');
      const authPayload = await new Promise<Record<string, unknown>>((resolve) => {
        (capturedOpts?.auth as (cb: (data: Record<string, unknown>) => void) => void)(
          resolve,
        );
      });

      expect(authPayload).toEqual({ token: FAKE_JWT });
      expect(capturedUri).not.toContain(FAKE_JWT);
      expect(window.localStorage?.length ?? 0).toBe(0);
      expect(window.sessionStorage?.length ?? 0).toBe(0);
      expect(document.cookie).toBe('');
    });

    it('disconnects cleanly on logout and when refreshAuth finds no token', async () => {
      await adapter.connect();
      expect(adapter.getState().status).toBe('connected');

      adapter.disconnect();
      expect(mockHandle.socket.disconnect).toHaveBeenCalled();
      expect(adapter.getState().status).toBe('disconnected');

      await adapter.connect();
      setRealtimeTokenProvider(() => null);
      await adapter.refreshAuth();
      expect(adapter.getState().status).toBe('disconnected');
    });
  });

  describe('Connection lifecycle, reconnection, and sanitized connect_error', () => {
    it('tracks connect, reconnect_attempt, reconnect_failed, and sanitized connect_error states', async () => {
      await adapter.connect();
      expect(adapter.getState().status).toBe('connected');

      mockHandle.managerEmitter.trigger('reconnect_attempt', 2);
      expect(adapter.getState()).toMatchObject({
        status: 'reconnecting',
        reconnectAttempt: 2,
      });

      mockHandle.emitter.trigger(
        'connect_error',
        new Error(`Unauthorized Bearer ${FAKE_JWT}`),
      );
      expect(adapter.getState().status).toBe('error');
      expect(adapter.getState().lastError).not.toContain(FAKE_JWT);
      expect(adapter.getState().lastError).toContain('[REDACTED]');

      mockHandle.managerEmitter.trigger('reconnect_failed');
      expect(adapter.getState().status).toBe('error');
      expect(adapter.getState().lastError).toContain('maximum attempts');
    });
  });

  describe('Controlled ping-pong connectivity check', () => {
    it('emits ping, validates pong response, and resolves latency', async () => {
      await adapter.connect();

      const promise = checkRealtimePingPong(adapter, {
        payload: 'hello',
        timeoutMs: 500,
      });

      expect(mockHandle.emitted).toContainEqual({
        event: 'ping',
        args: ['hello'],
      });

      mockHandle.emitter.trigger('pong', 'pong');
      const result = await promise;

      expect(result.payload).toBe('hello');
      expect(result.response).toBe('pong');
      expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    });

    it('rejects with explicit timeout error and cleans up listener when pong is not received', async () => {
      await adapter.connect();

      await expect(
        checkRealtimePingPong(adapter, { payload: 'hello', timeoutMs: 25 }),
      ).rejects.toThrow('Timed out waiting for Socket.IO pong after 25ms.');

      expect(mockHandle.emitter.listenerCount('pong')).toBe(1);
    });
  });

  describe('Typed domain subscriptions and unmount cleanup', () => {
    it('receives chat, notifications, reservations, payments, and presence events and unsubscribes on unmount', async () => {
      await adapter.connect();

      const received = {
        chat: [] as ChatMessagePayload[],
        notifications: [] as NotificationEventPayload[],
        reservations: [] as ReservationEventPayload[],
        payments: [] as PaymentEventPayload[],
        presence: [] as PresenceEventPayload[],
      };

      const SubscriptionsProbe: React.FC = () => {
        useChatMessagesSubscription((p) => received.chat.push(p), adapter);
        useNotificationsSubscription(
          (p) => received.notifications.push(p),
          adapter,
        );
        useReservationUpdatesSubscription(
          (p) => received.reservations.push(p),
          adapter,
        );
        usePaymentNotificationsSubscription(
          (p) => received.payments.push(p),
          adapter,
        );
        useUserPresenceSubscription((p) => received.presence.push(p), adapter);
        return <div>Subscribed</div>;
      };

      const { unmount } = render(<SubscriptionsProbe />);

      mockHandle.emitter.trigger('chat:message', {
        id: 'm1',
        roomId: 'r1',
        senderId: 'u1',
        content: 'Hola',
        sentAt: '2026-11-29T00:00:00Z',
      });
      mockHandle.emitter.trigger('notifications:new', {
        id: 'n1',
        type: 'info',
        title: 'Aviso',
        message: 'Nueva sesión',
        createdAt: '2026-11-29T00:00:00Z',
      });
      mockHandle.emitter.trigger('reservations:updated', {
        reservationId: 'res-1',
        status: 'CONFIRMED',
        tutorId: 't1',
        studentId: 's1',
        scheduledAt: '2026-11-30T10:00:00Z',
        updatedAt: '2026-11-29T00:00:00Z',
      });
      mockHandle.emitter.trigger('payments:updated', {
        paymentId: 'pay-1',
        reservationId: 'res-1',
        status: 'CAPTURED',
        amount: 10,
        currency: 'USD',
        updatedAt: '2026-11-29T00:00:00Z',
      });
      mockHandle.emitter.trigger('presence:changed', {
        userId: 't1',
        status: 'ONLINE',
        lastSeenAt: '2026-11-29T00:00:00Z',
      });

      expect(received.chat).toHaveLength(1);
      expect(received.notifications).toHaveLength(1);
      expect(received.reservations).toHaveLength(1);
      expect(received.payments).toHaveLength(1);
      expect(received.presence).toHaveLength(1);

      unmount();

      expect(mockHandle.emitter.listenerCount('chat:message')).toBe(0);
      expect(mockHandle.emitter.listenerCount('notifications:new')).toBe(0);
      expect(mockHandle.emitter.listenerCount('reservations:updated')).toBe(0);
      expect(mockHandle.emitter.listenerCount('payments:updated')).toBe(0);
      expect(mockHandle.emitter.listenerCount('presence:changed')).toBe(0);
    });
  });
});
