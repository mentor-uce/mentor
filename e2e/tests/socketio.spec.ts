import { io } from 'socket.io-client';
import { SOCKET_URL, WEB_ORIGIN, expect, test } from './helpers';

// MEN-77: authenticated Socket.IO ping -> pong on the /mentor namespace.
const connect = (auth?: { token: string }) =>
  io(`${SOCKET_URL}/mentor`, {
    path: '/socket.io',
    transports: ['websocket'],
    reconnection: false,
    auth,
    extraHeaders: { Origin: WEB_ORIGIN },
  });

test.describe('Socket.IO /mentor', () => {
  test('answers pong to ping when the client sends a valid token', async ({ accessToken }) => {
    const socket = connect({ token: accessToken });
    try {
      const reply = await new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('No pong received within 10 s')), 10_000);
        socket.on('connect_error', (error) => {
          clearTimeout(timer);
          reject(error);
        });
        socket.on('pong', (payload: string) => {
          clearTimeout(timer);
          resolve(payload);
        });
        socket.on('connect', () => socket.emit('ping', 'ping'));
      });
      expect(reply).toBe('pong');
    } finally {
      socket.close();
    }
  });

  test('rejects a client that connects without a token', async () => {
    const socket = connect();
    try {
      const outcome = await new Promise<string>((resolve) => {
        const timer = setTimeout(() => resolve('timeout'), 10_000);
        socket.on('connect_error', () => {
          clearTimeout(timer);
          resolve('rejected');
        });
        socket.on('disconnect', () => {
          clearTimeout(timer);
          resolve('rejected');
        });
      });
      expect(outcome).toBe('rejected');
    } finally {
      socket.close();
    }
  });
});
