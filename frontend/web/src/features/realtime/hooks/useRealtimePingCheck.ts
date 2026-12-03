import { useCallback, useEffect, useRef, useState } from 'react';
import { socketIoRealtimeAdapter } from '@/adapters';
import { sanitizeSensitiveText } from '@/features/identity/utils/logSanitizer';
import type { RealtimePort } from '@/ports';

const MAX_PING_PAYLOAD_LENGTH = 256;
const DEFAULT_PING_TIMEOUT_MS = 5000;

export interface RealtimePingResult {
  readonly payload: string;
  readonly response: 'pong';
  readonly latencyMs: number;
  readonly checkedAt: string;
}

export interface RealtimePingOptions {
  readonly payload?: string;
  readonly timeoutMs?: number;
}

/**
 * Executes a controlled `ping` -> `pong` connectivity check against the
 * `/mentor` Socket.IO namespace (`SocketIoServer.java`), validating response
 * payload (`'pong'`) and enforcing explicit timeout/connection failure handling.
 */
export function checkRealtimePingPong(
  port: RealtimePort = socketIoRealtimeAdapter,
  options: RealtimePingOptions = {},
): Promise<RealtimePingResult> {
  const payload = options.payload ?? 'hello';
  const timeoutMs = options.timeoutMs ?? DEFAULT_PING_TIMEOUT_MS;

  if (payload.length === 0 || payload.length > MAX_PING_PAYLOAD_LENGTH) {
    return Promise.reject(
      new Error(
        `Ping payload must be between 1 and ${MAX_PING_PAYLOAD_LENGTH} characters.`,
      ),
    );
  }

  const currentState = port.getState();
  if (currentState.status !== 'connected') {
    return Promise.reject(
      new Error(
        currentState.lastError ||
          'Real-time Socket.IO client is not connected.',
      ),
    );
  }

  return new Promise<RealtimePingResult>((resolve, reject) => {
    const startedAt = Date.now();
    let settled = false;
    let unsubscribePong = () => {};
    let unsubscribeState = () => {};

    const cleanup = () => {
      clearTimeout(timer);
      unsubscribePong();
      unsubscribeState();
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(
        new Error(
          `Timed out waiting for Socket.IO pong after ${timeoutMs}ms.`,
        ),
      );
    }, timeoutMs);

    unsubscribePong = port.onEvent('pong', (responsePayload) => {
      if (settled) return;
      settled = true;
      cleanup();

      if (responsePayload !== 'pong') {
        reject(
          new Error(
            `Unexpected pong payload received: ${sanitizeSensitiveText(String(responsePayload))}`,
          ),
        );
        return;
      }

      resolve({
        payload,
        response: 'pong',
        latencyMs: Math.max(0, Date.now() - startedAt),
        checkedAt: new Date().toISOString(),
      });
    });

    unsubscribeState = port.onStateChange((nextState) => {
      if (settled) return;
      if (nextState.status === 'disconnected' || nextState.status === 'error') {
        settled = true;
        cleanup();
        reject(
          new Error(
            nextState.lastError ||
              'Socket.IO connection closed before pong was received.',
          ),
        );
      }
    });

    port.sendPing(payload);
  });
}

export type PingCheckStatus = 'idle' | 'pending' | 'success' | 'error';

/**
 * React hook managing a controlled `ping` -> `pong` connectivity check with
 * explicit loading, success, timeout, and failure states.
 */
export function useRealtimePingCheck(
  port: RealtimePort = socketIoRealtimeAdapter,
) {
  const [status, setStatus] = useState<PingCheckStatus>('idle');
  const [result, setResult] = useState<RealtimePingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const runPingCheck = useCallback(
    async (options?: RealtimePingOptions): Promise<RealtimePingResult | null> => {
      setStatus('pending');
      setError(null);

      try {
        const pingResult = await checkRealtimePingPong(port, options);
        if (!isMountedRef.current) return null;
        setResult(pingResult);
        setStatus('success');
        return pingResult;
      } catch (err) {
        if (!isMountedRef.current) return null;
        const message = sanitizeSensitiveText(
          err instanceof Error
            ? err.message
            : 'Unable to complete Socket.IO ping-pong check.',
        );
        setError(message);
        setStatus('error');
        return null;
      }
    },
    [port],
  );

  const reset = useCallback(() => {
    setStatus('idle');
    setResult(null);
    setError(null);
  }, []);

  return {
    status,
    result,
    error,
    runPingCheck,
    reset,
  };
}
