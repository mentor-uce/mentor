import React, { useEffect } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { BookingsMockAdapter } from '@/adapters/bookingsMockAdapter';
import { ServiceDetailMockAdapter } from '@/adapters/servicesMockAdapter';
import { MOCK_SERVICES } from '@/features/catalog/model/serviceMocks';
import { useAuthStore } from '@/features/identity';
import { ServiceDetailPage } from './ServiceDetailPage';

const SAMPLE_SERVICE = MOCK_SERVICES[0];

const StoryHarness: React.FC<{
  readonly role?: 'STUDENT' | 'TUTOR';
  readonly takenSlotIds?: readonly string[];
}> = ({ role = 'STUDENT', takenSlotIds = [] }) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  useEffect(() => {
    useAuthStore.setState({
      status: 'authenticated',
      roles: [role],
      user: {
        id: role === 'TUTOR' ? SAMPLE_SERVICE.tutor.id : 'student-99',
        email: 'student@uce.edu.ec',
        fullName: 'Estudiante UCE',
        career: 'Ingeniería en Sistemas',
        emailVerified: true,
        roles: [role],
        activeRole: role,
      },
    });
    return () => {
      useAuthStore.getState().clearSession();
    };
  }, [role]);

  return (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/search/${SAMPLE_SERVICE.id}`]}>
        <Routes>
          <Route
            path="/search/:serviceId"
            element={
              <ServiceDetailPage
                port={new ServiceDetailMockAdapter([SAMPLE_SERVICE])}
                bookingsPort={new BookingsMockAdapter({ takenSlotIds })}
              />
            }
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

const meta = {
  title: 'Pages/Catalog/ServiceDetailPage',
  component: ServiceDetailPage,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof ServiceDetailPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const StudentSlotSelection: Story = {
  render: () => <StoryHarness role="STUDENT" />,
};

export const TutorOwnServiceReadOnly: Story = {
  render: () => <StoryHarness role="TUTOR" />,
};