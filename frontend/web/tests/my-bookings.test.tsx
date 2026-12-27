// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BookingsMockAdapter, INITIAL_MOCK_BOOKINGS } from '@/adapters/bookingsMockAdapter';
import { AuthenticatedShellLayout } from '@/layouts/AuthenticatedShellLayout';
import { MyBookingsPage } from '@/pages/bookings/MyBookingsPage';
import type { BookingResponse, BookingsPort, ServiceDetailPort } from '@/ports';

vi.mock('@/features/identity', () => ({
  useAuth: () => ({
    user: {
      fullName: 'Kevin Tenorio',
      email: 'kevin@uce.edu.ec',
      roles: ['STUDENT'],
      career: 'Sistemas de Información',
    },
    hasRole: (role: string) => role === 'STUDENT',
    logout: vi.fn(),
    logoutErrorMessage: null,
  }),
}));

afterEach(() => cleanup());

function renderBookingsPage(
  port: BookingsPort,
  serviceDetailPort?: ServiceDetailPort,
  withShell = false,
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/bookings']}>
        <Routes>
          {withShell ? (
            <Route element={<AuthenticatedShellLayout />}>
              <Route
                path="/bookings"
                element={
                  <MyBookingsPage
                    port={port}
                    serviceDetailPort={serviceDetailPort}
                    now={new Date('2026-12-15T12:00:00Z')}
                  />
                }
              />
              <Route path="/search" element={<p>Catálogo de tutorías</p>} />
            </Route>
          ) : (
            <>
              <Route
                path="/bookings"
                element={
                  <MyBookingsPage
                    port={port}
                    serviceDetailPort={serviceDetailPort}
                    now={new Date('2026-12-15T12:00:00Z')}
                  />
                }
              />
              <Route path="/search" element={<p>Catálogo de tutorías</p>} />
            </>
          )}
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('MyBookingsPage (MEN-193)', () => {
  it('renders bookings with PENDING, CONFIRMED, REJECTED, and CANCELLED badges and tutor names', async () => {
    const port = new BookingsMockAdapter({ initialBookings: INITIAL_MOCK_BOOKINGS });
    renderBookingsPage(port);

    expect(await screen.findByText('Física II · Mecánica')).toBeInTheDocument();
    expect(screen.getByText('Pendiente')).toBeInTheDocument();
    expect(screen.getByText('Confirmada')).toBeInTheDocument();
    expect(screen.getByText('Rechazada')).toBeInTheDocument();
    expect(screen.getByText('Cancelada')).toBeInTheDocument();

    expect(screen.getByText('Sarith Mijal')).toBeInTheDocument();
    expect(screen.getByText('Carlos Mendoza')).toBeInTheDocument();
    expect(screen.getByText('Ana Morales')).toBeInTheDocument();
    expect(screen.getByText('Diego Paredes')).toBeInTheDocument();
  });

  it('resolves human-readable tutor names instead of displaying raw UUIDs (MEN-143)', async () => {
    const rawUuidBooking: BookingResponse = {
      id: 'booking-uuid-1',
      serviceId: 'svc-uuid-1',
      slotId: 'slot-uuid-1',
      studentKeycloakId: 'student-1',
      tutorKeycloakId: '550e8400-e29b-41d4-a716-446655440000',
      tutorName: '550e8400-e29b-41d4-a716-446655440000',
      startsAt: '2026-12-18T14:00:00Z',
      endsAt: '2026-12-18T15:00:00Z',
      note: null,
      agreedPriceCents: 0,
      paymentRequired: false,
      status: 'PENDING',
      allowedActions: ['CANCEL'],
      createdAt: '2026-12-13T10:00:00Z',
    };

    const port = new BookingsMockAdapter({ initialBookings: [rawUuidBooking] });
    const serviceDetailPort: ServiceDetailPort = {
      getById: vi.fn().mockResolvedValue({
        id: 'svc-uuid-1',
        tutor: { id: '550e8400-e29b-41d4-a716-446655440000', fullName: 'María Fernanda Ruiz' },
        title: 'Ecuaciones Diferenciales',
        subject: 'Matemática',
        description: 'EDOs',
        modality: 'VIRTUAL',
        meetingPoint: null,
        currency: 'USD',
        hourlyPriceCents: 0,
        sessionPriceCents: 0,
        durationMinutes: 60,
        nextAvailableSlotAt: null,
        freeSlotCount: 1,
        createdAt: '2026-12-10T10:00:00Z',
      }),
      listSchedules: vi.fn(),
    };

    renderBookingsPage(port, serviceDetailPort);

    expect(await screen.findByText('María Fernanda Ruiz')).toBeInTheDocument();
    expect(screen.queryByText('550e8400-e29b-41d4-a716-446655440000')).not.toBeInTheDocument();
  });

  it('opens confirmation dialog, submits optional reason, and updates booking to Cancelada', async () => {
    const port = new BookingsMockAdapter({ initialBookings: [INITIAL_MOCK_BOOKINGS[0]] });
    renderBookingsPage(port);

    const cancelButton = await screen.findByRole('button', {
      name: 'Cancelar reserva Física II · Mecánica',
    });
    fireEvent.click(cancelButton);

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('¿Cancelar esta reserva?')).toBeInTheDocument();

    const reasonInput = within(dialog).getByLabelText('Motivo de cancelación (opcional)');
    fireEvent.change(reasonInput, { target: { value: 'Cruce con laboratorio' } });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmar cancelación' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(await screen.findByText('Reserva cancelada')).toBeInTheDocument();
    expect(screen.getByText('Cancelada')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Cancelar reserva Física II · Mecánica' }),
    ).not.toBeInTheDocument();
  });

  it('shows empty state and navigates to search when student has no bookings', async () => {
    const port = new BookingsMockAdapter({ initialBookings: [] });
    renderBookingsPage(port);

    expect(await screen.findByText('Aún no tienes reservas registradas')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Buscar tutorías' }));
    expect(await screen.findByText('Catálogo de tutorías')).toBeInTheDocument();
  });

  it('shows error banner with retry button and recovers on retry', async () => {
    const port: BookingsPort = {
      createBooking: vi.fn(),
      listMine: vi
        .fn()
        .mockRejectedValueOnce(new Error('503 Unavailable'))
        .mockRejectedValueOnce(new Error('503 Unavailable'))
        .mockResolvedValueOnce({
          content: [INITIAL_MOCK_BOOKINGS[0]],
          page: 0,
          size: 10,
          totalElements: 1,
          totalPages: 1,
        }),
      cancelBooking: vi.fn(),
    };

    renderBookingsPage(port);

    const retryButton = await screen.findByRole(
      'button',
      { name: 'Reintentar' },
      { timeout: 3000 },
    );
    fireEvent.click(retryButton);

    expect(await screen.findByText('Física II · Mecánica')).toBeInTheDocument();
  });

  it('renders cleanly inside AuthenticatedShellLayout (desktop sidebar & mobile bottom nav)', async () => {
    const port = new BookingsMockAdapter({ initialBookings: INITIAL_MOCK_BOOKINGS });
    renderBookingsPage(port, undefined, true);

    expect(await screen.findAllByText('Mis reservas')).not.toHaveLength(0);
    expect(await screen.findByText('Física II · Mecánica')).toBeInTheDocument();
  });
});