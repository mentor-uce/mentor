import type { Meta, StoryObj } from '@storybook/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { BookingsMockAdapter, INITIAL_MOCK_BOOKINGS } from '@/adapters/bookingsMockAdapter';
import type { BookingsPort } from '@/ports';
import { MyBookingsPage } from './MyBookingsPage';

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

const meta: Meta<typeof MyBookingsPage> = {
  title: 'Pages/Bookings/MyBookingsPage',
  component: MyBookingsPage,
  decorators: [
    (Story) => (
      <QueryClientProvider client={makeQueryClient()}>
        <MemoryRouter initialEntries={['/bookings']}>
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
type Story = StoryObj<typeof MyBookingsPage>;

export const WithAllStatuses: Story = {
  args: {
    port: new BookingsMockAdapter({ initialBookings: INITIAL_MOCK_BOOKINGS }),
    now: new Date('2026-12-15T12:00:00Z'),
  },
};

export const EmptyList: Story = {
  args: {
    port: new BookingsMockAdapter({ initialBookings: [] }),
  },
};

export const ErrorState: Story = {
  args: {
    port: {
      createBooking: () => Promise.reject(new Error('No disponible')),
      listMine: () => Promise.reject(new Error('Error de red al cargar reservas')),
      cancelBooking: () => Promise.reject(new Error('Error al cancelar')),
      confirmBooking: () => Promise.reject(new Error('Error al confirmar')),
      rejectBooking: () => Promise.reject(new Error('Error al rechazar')),
    } satisfies BookingsPort,
  },
};