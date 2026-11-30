import { io, type Socket } from 'socket.io-client';
import { runtimeConfig } from '@/config';
import { sanitizeSensitiveText } from '@/features/identity/utils/logSanitizer';
import type {
  RealtimeConnectionState,
  RealtimePort,
  RealtimeTokenProvider,
} from '@/ports';
import {
  MENTOR_SOCKET_NAMESPACE,
  type MentorClientToServerEvents,
  type MentorServerToClientEvents,
} from '@/services/realtime';

export type MentorTypedSocket = Socket<
  MentorServerToClientEvents,
  MentorClientToServerEvents
>;

export type SocketFactory = (
  uri: string,
  opts: Parameters<typeof io>[1],
) => MentorTypedSocket;

const INITIAL_STATE: RealtimeConnectionState = Object.freeze({
  status: 'disconnected',
  reconnectAttempt: 0,
  lastError: null,
  lastPongAt: null,
});

let realtimeTokenProvider: RealtimeTokenProvider | null = null;

/**
 * Registers the strictly in-memory token provider used for Socket.IO handshake auth.
 */
export function setRealtimeTokenProvider(
  provider: RealtimeTokenProvider | null,
): void {
  realtimeTokenProvider = provider;
}

/**
 * Socket.IO infrastructure adapter implementing `RealtimePort` against the
 * `/mentor` namespace (`runtimeConfig.socketOrigin` + `runtimeConfig.socketPath`)
 * using WebSocket transport and in-memory JWT handshake authentication.
 */
export class SocketIoRealtimeAdapter implements RealtimePort {
  private socket: MentorTypedSocket | null = null;
  private state: RealtimeConnectionState = INITIAL_STATE;
  private readonly stateListeners = new Set<
    (state: RealtimeConnectionState) => void
  >();
  private readonly socketFactory: SocketFactory;

  constructor(socketFactory: SocketFactory = io) {
    this.socketFactory = socketFactory;
  }

  getState(): RealtimeConnectionState {
    return this.state;
  }

  onStateChange(
    listener: (state: RealtimeConnectionState) => void,
  ): () => void {
    this.stateListeners.add(listener);
    listener(this.state);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  private updateState(partial: Partial<RealtimeConnectionState>): void {
    this.state = Object.freeze({ ...this.state, ...partial });
    for (const listener of this.stateListeners) {
      listener(this.state);
    }
  }

  private ensureSocket(): MentorTypedSocket {
    if (this.socket) {
      return this.socket;
    }

    const endpoint = `${runtimeConfig.socketOrigin}${MENTOR_SOCKET_NAMESPACE}`;
    const socket = this.socketFactory(endpoint, {
      path: runtimeConfig.socketPath,
      transports: ['websocket'],
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      auth: (cb) => {
        Promise.resolve(realtimeTokenProvider?.())
          .then((token) => {
            cb(token && token.trim().length > 0 ? { token: token.trim() } : {});
          })
          .catch(() => {
            cb({});
          });
      },
    });

    socket.on('connect', () => {
      this.updateState({
        status: 'connected',
        reconnectAttempt: 0,
        lastError: null,
      });
    });

    socket.on('disconnect', () => {
      this.updateState({
        status: 'disconnected',
      });
    });

    socket.on('connect_error', (err) => {
      const safeMessage = sanitizeSensitiveText(
        err?.message || 'Unable to connect to real-time server.',
      );
      this.updateState({
        status: 'error',
        lastError: safeMessage,
      });
    });

    socket.io.on('reconnect_attempt', (attempt: number) => {
      this.updateState({
        status: 'reconnecting',
        reconnectAttempt: attempt,
      });
    });

    socket.io.on('reconnect_failed', () => {
      this.updateState({
        status: 'error',
        lastError:
          'Unable to reconnect to real-time server after maximum attempts.',
      });
    });

    socket.on('pong', () => {
      this.updateState({
        lastPongAt: new Date().toISOString(),
      });
    });

    this.socket = socket;
    return socket;
  }

  async connect(): Promise<void> {
    const token = await realtimeTokenProvider?.();
    if (!token || token.trim().length === 0) {
      this.updateState({
        status: 'error',
        lastError: 'Missing in-memory access token for real-time connection.',
      });
      return;
    }

    const socket = this.ensureSocket();
    if (socket.connected) {
      return;
    }

    this.updateState({
      status: 'connecting',
      lastError: null,
    });
    socket.connect();
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
    }
    this.state = INITIAL_STATE;
    for (const listener of this.stateListeners) {
      listener(this.state);
    }
  }

  async refreshAuth(): Promise<void> {
    if (!this.socket) {
      return;
    }

    const token = await realtimeTokenProvider?.();
    if (!token || token.trim().length === 0) {
      this.disconnect();
      return;
    }

    if (this.socket.connected || this.state.status === 'reconnecting') {
      this.updateState({ status: 'connecting', lastError: null });
      this.socket.disconnect();
      this.socket.connect();
    }
  }

  sendPing(payload = 'hello'): void {
    const socket = this.socket;
    if (!socket || !socket.connected) {
      return;
    }
    socket.emit('ping', payload);
  }

  onEvent<K extends keyof MentorServerToClientEvents>(
    event: K,
    listener: MentorServerToClientEvents[K],
  ): () => void {
    const socket = this.ensureSocket();
    socket.on(event, listener as never);
    return () => {
      socket.off(event, listener as never);
    };
  }

  emitEvent<K extends keyof MentorClientToServerEvents>(
    event: K,
    ...args: Parameters<MentorClientToServerEvents[K]>
  ): void {
    const socket = this.socket;
    if (!socket || !socket.connected) {
      return;
    }
    socket.emit(event, ...args);
  }
}

/** Default singleton Socket.IO adapter instance for the Mentor Web SPA. */
export const socketIoRealtimeAdapter = new SocketIoRealtimeAdapter();
