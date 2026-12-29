// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mapMediaError, requestCameraAndMicrophone } from '@/utils/mediaPermissions';

function mockGetUserMedia(impl: () => Promise<unknown>) {
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: vi.fn(impl) },
  });
}

describe('requestCameraAndMicrophone (MEN-259)', () => {
  afterEach(() => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined });
  });

  it('reports unsupported when getUserMedia does not exist', async () => {
    const result = await requestCameraAndMicrophone();
    expect(result).toMatchObject({ ok: false, errorCode: 'unsupported' });
  });

  it('stops the probe tracks when the stream is not kept', async () => {
    const stop = vi.fn();
    mockGetUserMedia(async () => ({ getTracks: () => [{ stop }, { stop }] }));
    const result = await requestCameraAndMicrophone();
    expect(result.ok).toBe(true);
    expect(stop).toHaveBeenCalledTimes(2);
  });

  it('returns the live stream when asked to keep it', async () => {
    const stream = { getTracks: () => [] };
    mockGetUserMedia(async () => stream);
    const result = await requestCameraAndMicrophone({ keepStream: true });
    expect(result.stream).toBe(stream);
  });

  it('maps denial to a Spanish message', async () => {
    mockGetUserMedia(async () => {
      throw Object.assign(new Error('x'), { name: 'NotAllowedError' });
    });
    const result = await requestCameraAndMicrophone();
    expect(result.errorCode).toBe('denied');
    expect(result.message).toMatch(/permiso/);
  });

  it('maps known error names', () => {
    expect(mapMediaError({ name: 'NotFoundError' })).toBe('not_found');
    expect(mapMediaError({ name: 'NotReadableError' })).toBe('in_use');
    expect(mapMediaError(null)).toBe('unknown');
  });
});
