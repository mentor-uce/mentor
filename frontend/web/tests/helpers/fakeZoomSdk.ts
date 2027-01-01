import { vi } from 'vitest';
import type { ZoomSdkModule } from '@/features/session';

/** In-memory stand-in for `@zoom/videosdk`: records the calls and lets a test fire SDK events. */
export function makeFakeZoomSdk(
  overrides: { startVideo?: () => Promise<void>; join?: () => Promise<unknown> } = {},
) {
  const handlers: Record<string, (payload: never) => void> = {};
  const stream = {
    startAudio: vi.fn(async () => ''),
    startVideo: vi.fn(overrides.startVideo ?? (async () => '')),
    stopVideo: vi.fn(async () => ''),
    muteAudio: vi.fn(async () => ''),
    attachVideo: vi.fn(async (userId: number) => {
      const element = document.createElement('div');
      element.dataset.user = String(userId);
      return element;
    }),
    detachVideo: vi.fn(async () => []),
  };
  const client = {
    init: vi.fn(async () => ''),
    join: vi.fn(overrides.join ?? (async () => '')),
    leave: vi.fn(async () => ''),
    on: vi.fn((event: string, cb: (payload: never) => void) => {
      handlers[event] = cb;
    }),
    off: vi.fn(),
    getMediaStream: () => stream,
    getCurrentUserInfo: () => ({ userId: 1 }),
    getAllUser: () => [
      { userId: 1, bVideoOn: true },
      { userId: 2, bVideoOn: true },
    ],
  };
  const sdk = {
    default: { createClient: () => client },
    VideoQuality: { Video_360P: 2 },
  } as unknown as ZoomSdkModule;
  return { sdk, client, stream, handlers };
}
