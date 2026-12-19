// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BookingsMockAdapter,
  INITIAL_MOCK_TUTOR_BOOKINGS,
} from '@/adapters/bookingsMockAdapter';
import { AuthenticatedShellLayout } from '@/layouts/AuthenticatedShellLayout';
import { TutorBookingsPage } from '@/pages/tutor/TutorBookingsPage';
import {
  InvalidBookingTransitionError,
  SlotTakenError,
} from '@/ports';
import type { BookingResponse, BookingsPort, ServiceDetailPort } from '@/ports';

vi.mock('@/features/identity', () => ({
  useAuth: () => ({
    user: {
      fullName: 'Kevin Tenorio',
      email: 'kevin@uce.edu.ec',
      roles: ['STUDENT', 'TUTOR'],
      career: 'Sistemas de Información',
    },
    hasRole: (role: string) => role === 'STUDENT' || role === 'TUTOR',
    logout: vi.fn(),
    logoutErrorMessage: null,
  }),
}));

afterEach(() => cleanup());

function renderTutorBookingsPage(
  port: BookingsPort,
  serviceDetailPort?: ServiceDetailPort,
  withShell = false,
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/tutor/bookings']}>
        <Routes>
          {withShell ? (
            <Route element={<AuthenticatedShellLayout />}>
              <Route
                path="/tutor/bookings"
                element={
                  <TutorBookingsPage
                    port={port}
                    serviceDetailPort={serviceDetailPort}
                    now={new Date('2026-12-15T12:00:00Z')}
                  />
                }
              />
            </Route>
          ) : (
            <Route
              path="/tutor/bookings"
              element={
                <TutorBookingsPage
                  port={port}
                  serviceDetailPort={serviceDetailPort}
                  now={new Date('2026-12-15T12:00:00Z')}
                />
              }
            />
          )}
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('TutorBookingsPage (MEN-198)', () => {
  it('fetches bookings with role=TUTOR and renders student names, notes, and confirm/reject buttons for upcoming PENDING requests', async () => {
    const mockAdapter = new BookingsMockAdapter({
      initialBookings: INITIAL_MOCK_TUTOR_BOOKINGS,
    });
    const listSpy = vi.spyOn(mockAdapter, 'listMine');

    renderTutorBookingsPage(mockAdapter);

    expect(await screen.findByText('Mateo Villacís')).toBeInTheDocument();
    expect(screen.getByText('Valeria Paredes')).toBeInTheDocument();
    expect(screen.getByText('Sebastián Ortiz')).toBeInTheDocument();
    expect(screen.getByText('Camila Zambrano')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Nota del estudiante: Necesito ayuda con hooks personalizados y manejo de estado.',
      ),
    ).toBeInTheDocument();

    expect(listSpy).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'TUTOR', page: 0, size: 10 }),
      expect.anything(),
    );

   // Confirm and Reject are shown for upcoming PENDING requests even when allowedActions only has CANCEL
    expect(
      screen.getByRole('button', { name: 'Confirmar solicitud de Mateo Villacís' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Rechazar solicitud de Mateo Villacís' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Confirmar solicitud de Sebastián Ortiz' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Rechazar solicitud de Camila Zambrano' }),
    ).not.toBeInTheDocument();
  });

  it('confirms a pending request and invalidates the bookings query', async () => {
    const port = new BookingsMockAdapter({
      initialBookings: [INITIAL_MOCK_TUTOR_BOOKINGS[0]],
    });
    renderTutorBookingsPage(port);

    const confirmBtn = await screen.findByRole('button', {
      name: 'Confirmar solicitud de Mateo Villacís',
    });
    fireEvent.click(confirmBtn);

    expect(await screen.findByText('Solicitud confirmada')).toBeInTheDocument();
    expect(screen.getByText('Confirmada')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Confirmar solicitud de Mateo Villacís' }),
    ).not.toBeInTheDocument();
  });

  it('opens reject modal, submits optional reason, and marks booking as Rechazada', async () => {
    const port = new BookingsMockAdapter({
      initialBookings: [INITIAL_MOCK_TUTOR_BOOKINGS[0]],
    });
    renderTutorBookingsPage(port);

    const rejectBtn = await screen.findByRole('button', {
      name: 'Rechazar solicitud de Mateo Villacís',
    });
    fireEvent.click(rejectBtn);

    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByText('¿Rechazar solicitud de tutoría?'),
    ).toBeInTheDocument();

    const reasonInput = within(dialog).getByLabelText('Motivo de rechazo (opcional)');
    fireEvent.change(reasonInput, { target: { value: 'Cruce con reunión de facultad' } });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmar rechazo' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(await screen.findByText('Solicitud rechazada')).toBeInTheDocument();
    expect(screen.getByText('Rechazada')).toBeInTheDocument();
  });

  it('handles 409 SLOT_TAKEN with a friendly message and refreshes the bookings list', async () => {
    const initialBooking: BookingResponse = INITIAL_MOCK_TUTOR_BOOKINGS[0];
    const refreshedBooking: BookingResponse = {
      ...initialBooking,
      status: 'REJECTED',
      allowedActions: [],
      reasonCode: 'SLOT_ASSIGNED_TO_ANOTHER_BOOKING',
    };

    const port: BookingsPort = {
      createBooking: vi.fn(),
      listMine: vi
        .fn()
        .mockResolvedValueOnce({
          content: [initialBooking],
          page: 0,
          size: 10,
          totalElements: 1,
          totalPages: 1,
        })
        .mockResolvedValueOnce({
          content: [refreshedBooking],
          page: 0,
          size: 10,
          totalElements: 1,
          totalPages: 1,
        }),
      cancelBooking: vi.fn(),
      confirmBooking: vi.fn().mockRejectedValueOnce(new SlotTakenError()),
      rejectBooking: vi.fn(),
    };

    renderTutorBookingsPage(port);

    const confirmBtn = await screen.findByRole('button', {
      name: 'Confirmar solicitud de Mateo Villacís',
    });
    fireEvent.click(confirmBtn);

    expect(await screen.findByText('Horario ya asignado')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Este horario ya fue confirmado para otro estudiante. Actualizamos la lista de solicitudes.',
      ),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(port.listMine).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText('Rechazada')).toBeInTheDocument();
  });

  it('handles 409 INVALID_BOOKING_TRANSITION on reject with a friendly message and refresh', async () => {
    const initialBooking: BookingResponse = INITIAL_MOCK_TUTOR_BOOKINGS[0];
    const refreshedBooking: BookingResponse = {
      ...initialBooking,
      status: 'CANCELLED',
      allowedActions: [],
    };

    const port: BookingsPort = {
      createBooking: vi.fn(),
      listMine: vi
        .fn()
        .mockResolvedValueOnce({
          content: [initialBooking],
          page: 0,
          size: 10,
          totalElements: 1,
          totalPages: 1,
        })
        .mockResolvedValueOnce({
          content: [refreshedBooking],
          page: 0,
          size: 10,
          totalElements: 1,
          totalPages: 1,
        }),
      cancelBooking: vi.fn(),
      confirmBooking: vi.fn(),
      rejectBooking: vi
        .fn()
        .mockRejectedValueOnce(new InvalidBookingTransitionError()),
    };

    renderTutorBookingsPage(port);

    const rejectBtn = await screen.findByRole('button', {
      name: 'Rechazar solicitud de Mateo Villacís',
    });
    fireEvent.click(rejectBtn);

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmar rechazo' }));

    expect(await screen.findByText('La solicitud ya cambió de estado')).toBeInTheDocument();
    await waitFor(() => {
      expect(port.listMine).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText('Cancelada')).toBeInTheDocument();
  });

  it('renders cleanly inside AuthenticatedShellLayout for TUTOR role', async () => {
    const port = new BookingsMockAdapter({
      initialBookings: INITIAL_MOCK_TUTOR_BOOKINGS,
    });
    renderTutorBookingsPage(port, undefined, true);

    expect(await screen.findAllByText('Solicitudes de tutoría')).not.toHaveLength(0);
    expect(await screen.findByText('Mateo Villacís')).toBeInTheDocument();
  });
});