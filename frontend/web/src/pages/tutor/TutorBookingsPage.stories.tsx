import type { Meta, StoryObj } from '@storybook/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import {
  BookingsMockAdapter,
  INITIAL_MOCK_TUTOR_BOOKINGS,
} from '@/adapters/bookingsMockAdapter';
import { SlotTakenError } from '@/ports';
import type { BookingsPort } from '@/ports';
import { TutorBookingsPage } from './TutorBookingsPage';

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

const meta: Meta<typeof TutorBookingsPage> = {
  title: 'Pages/Tutor/TutorBookingsPage',
  component: TutorBookingsPage,
  decorators: [
    (Story) => (
      <QueryClientProvider client={makeQueryClient()}>
        <MemoryRouter initialEntries={['/tutor/bookings']}>
          <Story />
        </MemoryRouter>
      </QueryClientProvider>
    ),
  ],
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;
type Story = StoryObj<typeof TutorBookingsPage>;

export const WithIncomingRequests: Story = {
  args: {
    port: new BookingsMockAdapter({ initialBookings: INITIAL_MOCK_TUTOR_BOOKINGS }),
    now: new Date('2026-12-15T12:00:00Z'),
  },
};

export const EmptyRequests: Story = {
  args: {
    port: new BookingsMockAdapter({ initialBookings: [] }),
  },
};

export const SlotTakenConflictOnConfirm: Story = {
  args: {
    port: new BookingsMockAdapter({
      initialBookings: INITIAL_MOCK_TUTOR_BOOKINGS,
      takenSlotIds: ['slot-201'],
    }),
    now: new Date('2026-12-15T12:00:00Z'),
  },
};

export const ErrorState: Story = {
  args: {
    port: {
      createBooking: () => Promise.reject(new Error('No disponible')),
      listMine: () => Promise.reject(new Error('Error de red al cargar solicitudes')),
      cancelBooking: () => Promise.reject(new Error('Error al cancelar')),
      confirmBooking: () => Promise.reject(new SlotTakenError()),
      rejectBooking: () => Promise.reject(new Error('Error al rechazar')),
    } satisfies BookingsPort,
  },
};