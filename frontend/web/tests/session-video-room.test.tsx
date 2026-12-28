// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildRoomEmbedUrl } from '@/features/session';
import { SessionPage } from '@/pages/bookings/SessionPage';
import { VideoRoomError } from '@/ports';
import type { BookingResponse, VideoRoomPort, VideoRoomResponse } from '@/ports';

afterEach(cleanup);

const BOOKING: BookingResponse = {
  id: 'b-1',
  serviceId: 's-1',
  slotId: 'sl-1',
  studentKeycloakId: 'u-1',
  tutorKeycloakId: 'u-2',
  serviceTitle: 'Física II',
  startsAt: '2026-12-29T15:00:00Z',
  endsAt: '2026-12-29T16:00:00Z',
  note: null,
  agreedPriceCents: 0,
  paymentRequired: false,
  status: 'CONFIRMED',
  allowedActions: [],
  createdAt: '2026-12-28T10:00:00Z',
};

const ROOM: VideoRoomResponse = {
  bookingId: 'b-1',
  provider: 'jitsi',
  status: 'READY',
  joinUrl: 'https://meet.example.com/room-b1',
  accessToken: 'tok',
  opensAt: '2026-12-29T14:50:00Z',
  closesAt: '2026-12-29T16:10:00Z',
};

function renderPage(port: VideoRoomPort) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/session/b-1']}>
        <Routes>
          <Route path="/session/:bookingId" element={<SessionPage port={port} />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function makePort(overrides: Partial<VideoRoomPort> = {}): VideoRoomPort {
  return {
    getBooking: vi.fn(async () => BOOKING),
    getVideoRoom: vi.fn(async () => ROOM),
    ...overrides,
  };
}

describe('buildRoomEmbedUrl', () => {
  it('accepts https and adds the token', () => {
    expect(buildRoomEmbedUrl('https://meet.example.com/r', 'abc')).toBe(
      'https://meet.example.com/r?token=abc',
    );
    expect(buildRoomEmbedUrl('https://meet.example.com/r', null)).toBe('https://meet.example.com/r');
  });

  it('rejects non-https and invalid urls', () => {
    expect(buildRoomEmbedUrl('http://meet.example.com/r', null)).toBeNull();
    expect(buildRoomEmbedUrl('javascript:alert(1)', null)).toBeNull();
    expect(buildRoomEmbedUrl('not a url', null)).toBeNull();
  });
});

describe('SessionPage (MEN-227)', () => {
  it('does not ask for the room until the user presses join, then embeds it with camera and mic', async () => {
    const port = makePort();
    renderPage(port);

    fireEvent.click(await screen.findByRole('button', { name: 'Unirme a la sala' }));

    const frame = await screen.findByTitle('Sala de video');
    expect(frame).toHaveAttribute('src', 'https://meet.example.com/room-b1?token=tok');
    expect(frame.getAttribute('allow')).toContain('camera');
    expect(frame.getAttribute('allow')).toContain('microphone');
    expect(port.getVideoRoom).toHaveBeenCalledTimes(1);
  });

  it('shows "Preparando la sala" on ROOM_PROVISIONING and joins on retry', async () => {
    const getVideoRoom = vi
      .fn<VideoRoomPort['getVideoRoom']>()
      .mockRejectedValueOnce(new VideoRoomError('PROVISIONING'))
      .mockResolvedValue(ROOM);
    renderPage(makePort({ getVideoRoom }));

    fireEvent.click(await screen.findByRole('button', { name: 'Unirme a la sala' }));
    expect(await screen.findByText('Preparando la sala')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByTitle('Sala de video')).toBeInTheDocument();
  });

  it.each([
    ['NOT_AVAILABLE', 'La sala no está disponible'],
    ['PAYMENT_NOT_HELD', 'Falta completar el pago'],
    ['PROVIDER_UNAVAILABLE', 'Servicio de video no disponible'],
  ] as const)('explains the %s error', async (reason, title) => {
    renderPage(makePort({ getVideoRoom: vi.fn(async () => Promise.reject(new VideoRoomError(reason))) }));
    fireEvent.click(await screen.findByRole('button', { name: 'Unirme a la sala' }));
    expect(await screen.findByText(title)).toBeInTheDocument();
  });

  it('blocks users who are not part of the booking', async () => {
    renderPage(
      makePort({ getBooking: vi.fn(async () => Promise.reject(new VideoRoomError('FORBIDDEN'))) }),
    );
    expect(await screen.findByText('No tienes acceso a esta sesión')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Unirme a la sala' })).not.toBeInTheDocument();
  });

  it('does not offer the room for a booking that is not confirmed', async () => {
    const port = makePort({
      getBooking: vi.fn(async () => ({ ...BOOKING, status: 'PENDING' as const })),
    });
    renderPage(port);
    expect(await screen.findByText('Esta reserva no está confirmada')).toBeInTheDocument();
    await waitFor(() => expect(port.getVideoRoom).not.toHaveBeenCalled());
  });

  it('refuses to embed an insecure join url', async () => {
    renderPage(
      makePort({ getVideoRoom: vi.fn(async () => ({ ...ROOM, joinUrl: 'http://insecure.example.com' })) }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Unirme a la sala' }));
    expect(await screen.findByText('Enlace de sala no válido')).toBeInTheDocument();
    expect(screen.queryByTitle('Sala de video')).not.toBeInTheDocument();
  });
});
