import type {
  MentorClientToServerEvents,
  MentorServerToClientEvents,
} from '@/services/realtime';

/** Lifecycle states for the authenticated Socket.IO connection */
export type RealtimeConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error';

/** Immutable snapshot of the current real-time connection state */
export interface RealtimeConnectionState {
  readonly status: RealtimeConnectionStatus;
  readonly reconnectAttempt: number;
  readonly lastError: string | null;
  readonly lastPongAt: string | null;
}

/**
 * In-memory token provider returning the active OIDC access token without
 * reading `localStorage`, `sessionStorage`, or `document.cookie`.
 */
export type RealtimeTokenProvider = () =>
  | string
  | null
  | undefined
  | Promise<string | null | undefined>;

/**
 * Outbound port decoupling React UI and feature contexts from `socket.io-client`.
 */
export interface RealtimePort {
  connect(): Promise<void>;
  disconnect(): void;
  refreshAuth(): Promise<void>;
  sendPing(payload?: string): void;
  getState(): RealtimeConnectionState;
  onStateChange(
    listener: (state: RealtimeConnectionState) => void,
  ): () => void;
  onEvent<K extends keyof MentorServerToClientEvents>(
    event: K,
    listener: MentorServerToClientEvents[K],
  ): () => void;
  emitEvent<K extends keyof MentorClientToServerEvents>(
    event: K,
    ...args: Parameters<MentorClientToServerEvents[K]>
  ): void;
}
