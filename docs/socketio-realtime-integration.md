# MEN-31: Socket.IO Real-Time Communication Integration

This document describes the architecture, runtime configuration, authentication lifecycle, typed event contracts, and validation procedure for the Socket.IO real-time client in `frontend/web`.

## 1. Runtime Configuration & `/mentor` Namespace

The SPA resolves Socket.IO connection settings in `frontend/web/src/config/runtime.ts` (`resolveRuntimeConfig()`):

1. `window.__MENTOR_CONFIG__.socketOrigin` → `VITE_SOCKET_ORIGIN` → `'http://localhost:9092'` (matching `mentor.socket.port=9092` in `backend/src/main/resources/application.properties`).
2. `window.__MENTOR_CONFIG__.socketPath` → `VITE_SOCKET_PATH` → `'/socket.io'` (matching `config.setContext("/socket.io")` in `SocketIoServer.java`).

### Transport & Namespace Contract (`SocketIoServer.java`)
- **Namespace**: `/mentor` (`MENTOR_SOCKET_NAMESPACE`). The default root namespace `""` disconnects immediately on the backend.
- **Transport**: `['websocket']` (`Transport.WEBSOCKET`).
- **Deploy-Time Overrides**: `frontend/web/public/config.js` allows overriding `socketOrigin` and `socketPath` at deploy time without rebuilding the Vite bundle.

## 2. In-Memory Handshake Authentication & Lifecycle

- **Strict In-Memory Token Injection**: `tokenMemoryStore.ts` binds `setRealtimeTokenProvider(() => ensureFreshAccessToken(30))`. `SocketIoRealtimeAdapter` passes `{ token }` via the Socket.IO `auth` callback (`auth: (cb) => ...`) and never appends `token` or `access_token` to URL query parameters (which `SocketIoServer.java` explicitly rejects) and never touches `localStorage`, `sessionStorage`, or `document.cookie`.
- **Auth-Synchronized Lifecycle (`RealtimeProvider.tsx` & `AuthProvider.tsx`)**:
  - **Login / Bootstrap**: Connects automatically when `isAuthenticated` becomes `true`.
  - **Token Refresh / Tutor Activation**: Calls `refreshAuth()` so the backend socket handshake receives the updated JWT claims.
  - **Logout / `401` / Session Expiration**: Immediately disconnects the socket and resets connection state to `'disconnected'`.
  - **Reconnection & Error Sanitization**: Tracks `connect`, `disconnect`, `reconnect_attempt`, `reconnect_failed`, and sanitizes `connect_error` messages via `sanitizeSensitiveText` so JWTs or secrets never leak to UI banners.

## 3. `ping` → `pong` Connectivity Check & Domain Event Contracts

### Controlled `ping-pong` Contract
Aligned with `SocketIoServer.java`:
- Client emits `'ping'` with a string payload (`1` to `256` characters, default `'hello'`).
- Server validates JWT and responds with `'pong'` (`'pong'`).
- `checkRealtimePingPong` (`src/features/realtime/hooks/useRealtimePingCheck.ts`) validates connection status, enforces a `5000ms` timeout by default, verifies the `'pong'` response payload, and cleans up listeners on completion or timeout.

### Domain Event Contracts (`src/services/realtime/contracts.ts`)
All UI and feature modules subscribe via `useRealtime()` or `src/features/realtime/hooks/useRealtimeSubscriptions.ts`, which automatically unsubscribe (`off`) on unmount. `useRealtimeBusinessSync` invalidates TanStack Query caches so REST endpoints remain the authoritative source of truth.

| Direction | Event | Payload / Purpose |
| --- | --- | --- |
| Client → Server | `ping` | `string` (`<= 256` chars) connectivity probe |
| Server → Client | `pong` | `'pong'` connectivity acknowledgement |
| Server → Client | `chat:message` | `ChatMessagePayload` (`id`, `roomId`, `senderId`, `content`, `sentAt`) |
| Client → Server | `chat:send` | `ChatSendPayload` (`roomId`, `content`) |
| Server → Client | `notifications:new` | `NotificationEventPayload` (triggers sanitized toast + invalidates `['notifications']`) |
| Server → Client | `reservations:updated` | `ReservationEventPayload` (invalidates `['reservations']`) |
| Server → Client | `payments:updated` | `PaymentEventPayload` (invalidates `['payments']`) |
| Server → Client | `presence:changed` | `PresenceEventPayload` (`userId`, `status`, `lastSeenAt`) |
| Client → Server | `presence:update` | `{ status: 'ONLINE' \| 'AWAY' \| 'OFFLINE' }` |

## 4. Local Validation & Automated Tests

1. **Start Backend with Socket.IO enabled**:
   ```powershell
   cd backend
   $env:SOCKET_IO_ENABLED="true"
   docker compose up -d
   ```
2. **Start `frontend/web` and inspect `/dashboard`**:
   - Authenticate via Keycloak (`/login`).
   - In `RealtimeStatusCard` on `/dashboard`, confirm status **`Conectado (/mentor)`** and click **Probar ping-pong** to verify `"pong"` response and latency (`ms`).
3. **Run Automated Tests & Production Builds**:
   ```powershell
   cd frontend/web
   npm test -- --run
   npm run build
   ```
   ```powershell
   cd frontend/landing
   $env:ASTRO_TELEMETRY_DISABLED="1"
   npm run build
   ```
