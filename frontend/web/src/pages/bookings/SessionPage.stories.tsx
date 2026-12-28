import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { BookingResponse, VideoRoomPort } from '@/ports';
import { VideoRoomError } from '@/ports';
import { SessionPage } from './SessionPage';

const BOOKING: BookingResponse = {
  id: 'b-1',
  serviceId: 's-1',
  slotId: 'sl-1',
  studentKeycloakId: 'u-1',
  tutorKeycloakId: 'u-2',
  serviceTitle: 'Física II · Mecánica',
  startsAt: '2026-12-29T15:00:00Z',
  endsAt: '2026-12-29T16:00:00Z',
  note: null,
  agreedPriceCents: 0,
  paymentRequired: false,
  status: 'CONFIRMED',
  allowedActions: [],
  createdAt: '2026-12-28T10:00:00Z',
};

const meta: Meta<typeof SessionPage> = { title: 'Pages/SessionPage', component: SessionPage };
export default meta;
type Story = StoryObj<typeof SessionPage>;

const Harness: React.FC<{ readonly port: VideoRoomPort }> = ({ port }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={['/session/b-1']}>
      <Routes>
        <Route path="/session/:bookingId" element={<SessionPage port={port} />} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>
);

export const ReadyToJoin: Story = {
  render: () => (
    <Harness
      port={{
        getBooking: async () => BOOKING,
        getVideoRoom: async () => {
          throw new VideoRoomError('PROVISIONING');
        },
      }}
    />
  ),
};

export const NotAllowed: Story = {
  render: () => (
    <Harness
      port={{
        getBooking: async () => {
          throw new VideoRoomError('FORBIDDEN');
        },
        getVideoRoom: async () => {
          throw new VideoRoomError('FORBIDDEN');
        },
      }}
    />
  ),
};
