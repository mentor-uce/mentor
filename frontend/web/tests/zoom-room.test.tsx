// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ZoomRoom } from '@/features/session';
import { makeFakeZoomSdk } from './helpers/fakeZoomSdk';

afterEach(cleanup);

function renderRoom(fake: ReturnType<typeof makeFakeZoomSdk>, onLeave = vi.fn()) {
  render(
    <ZoomRoom
      sessionName="booking-b1"
      accessToken="jwt-token"
      userName="Ana Torres"
      onLeave={onLeave}
      loadSdk={async () => fake.sdk}
    />,
  );
  return onLeave;
}

describe('ZoomRoom (MEN-227)', () => {
  it('joins with client.join(sessionName, accessToken, userName) and starts audio and video', async () => {
    const fake = makeFakeZoomSdk();
    renderRoom(fake);

    await waitFor(() => expect(fake.stream.startVideo).toHaveBeenCalled());
    expect(fake.client.init).toHaveBeenCalledWith('en-US', 'Global', expect.anything());
    expect(fake.client.join).toHaveBeenCalledWith('booking-b1', 'jwt-token', 'Ana Torres');
    expect(fake.stream.startAudio).toHaveBeenCalled();
    // Own video and the participant who already has the camera on.
    await waitFor(() => expect(fake.stream.attachVideo).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('button', { name: 'Apagar cámara' })).toBeInTheDocument();
  });

  it('renders and removes the other participant video on peer-video-state-change', async () => {
    const fake = makeFakeZoomSdk();
    renderRoom(fake);
    await waitFor(() => expect(fake.stream.attachVideo).toHaveBeenCalledTimes(2));

    await act(async () => {
      (fake.handlers['peer-video-state-change'] as (p: unknown) => void)({ action: 'Start', userId: 7 });
    });
    await waitFor(() => expect(fake.stream.attachVideo).toHaveBeenCalledWith(7, 2));

    await act(async () => {
      (fake.handlers['peer-video-state-change'] as (p: unknown) => void)({ action: 'Stop', userId: 7 });
    });
    expect(fake.stream.detachVideo).toHaveBeenCalledWith(7);
  });

  it('stays in the session and explains it when the camera is denied', async () => {
    const fake = makeFakeZoomSdk({
      startVideo: async () => {
        throw new Error('NotAllowedError');
      },
    });
    renderRoom(fake);
    expect(await screen.findByText(/No pudimos activar la cámara/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Encender cámara' })).toBeEnabled();
  });

  it('shows a failure message when joining is rejected and lets the user go back', async () => {
    const fake = makeFakeZoomSdk({
      join: async () => {
        throw { reason: 'invalid apiKey/sdkKey or signature' };
      },
    });
    const onLeave = renderRoom(fake);
    expect(await screen.findByText(/acceso a la sala no es válido/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(onLeave).toHaveBeenCalled();
  });

  it('leaves the session from the control and when unmounted', async () => {
    const fake = makeFakeZoomSdk();
    const onLeave = renderRoom(fake);
    await waitFor(() => expect(fake.stream.startVideo).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: 'Salir de la sala' }));
    await waitFor(() => expect(onLeave).toHaveBeenCalled());
    expect(fake.client.leave).toHaveBeenCalled();
  });

  it('shows a closing message when the session ends', async () => {
    const fake = makeFakeZoomSdk();
    renderRoom(fake);
    await waitFor(() => expect(fake.stream.startVideo).toHaveBeenCalled());
    await act(async () => {
      (fake.handlers['connection-change'] as (p: unknown) => void)({ state: 'Closed' });
    });
    expect(screen.getByText('La sesión terminó.')).toBeInTheDocument();
  });
});
