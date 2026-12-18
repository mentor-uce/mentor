/**
 * Typed Socket.IO event contracts for the Mentor `/mentor` namespace (MEN-31).
 *
 * `ping` / `pong` match the active backend `SocketIoServer.java` scaffold
 * (`@ConditionalOnProperty("mentor.socket.enabled")`), while domain events
 * (`chat`, `notifications`, `reservations`, `payments`, `presence`) define the
 * typed payload contracts aligned with the platform architecture.
 */

export const MENTOR_SOCKET_NAMESPACE = '/mentor' as const;

export interface ChatMessagePayload {
  readonly id: string;
  readonly roomId: string;
  readonly senderId: string;
  readonly senderName?: string;
  readonly content: string;
  readonly sentAt: string;
}

export interface ChatSendPayload {
  readonly roomId: string;
  readonly content: string;
}

export interface NotificationEventPayload {
  readonly id: string;
  readonly type: 'info' | 'success' | 'warning' | 'error';
  readonly title: string;
  readonly message: string;
  readonly createdAt: string;
}

export interface ReservationEventPayload {
  readonly reservationId: string;
  readonly status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';
  readonly tutorId: string;
  readonly studentId: string;
  readonly scheduledAt: string;
  readonly updatedAt: string;
}

export interface PaymentEventPayload {
  readonly paymentId: string;
  readonly reservationId: string;
  readonly status: 'PENDING' | 'AUTHORIZED' | 'CAPTURED' | 'FAILED' | 'REFUNDED';
  readonly amount: number;
  readonly currency: string;
  readonly updatedAt: string;
}

export interface PresenceEventPayload {
  readonly userId: string;
  readonly status: 'ONLINE' | 'AWAY' | 'OFFLINE';
  readonly lastSeenAt: string;
}

/** Events emitted by the backend `/mentor` namespace to connected clients */
export interface MentorServerToClientEvents {
  pong: (payload: string) => void;
  'chat:message': (payload: ChatMessagePayload) => void;
  'notifications:new': (payload: NotificationEventPayload) => void;
  'reservations:updated': (payload: ReservationEventPayload) => void;
  'payments:updated': (payload: PaymentEventPayload) => void;
  'presence:changed': (payload: PresenceEventPayload) => void;
}

/** Events emitted by the SPA client to the backend `/mentor` namespace */
export interface MentorClientToServerEvents {
  ping: (payload: string) => void;
  'chat:send': (payload: ChatSendPayload) => void;
  'presence:update': (payload: { status: PresenceEventPayload['status'] }) => void;
}
