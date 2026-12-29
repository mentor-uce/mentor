import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { queryKeys } from '@/app/queryKeys';
import { PublicTutorProfilePage } from './PublicTutorProfilePage';

const meta: Meta<typeof PublicTutorProfilePage> = {
  title: 'Pages/PublicTutorProfilePage',
  component: PublicTutorProfilePage,
};
export default meta;

type Story = StoryObj<typeof PublicTutorProfilePage>;

const Harness: React.FC<{ readonly seeded: boolean }> = ({ seeded }) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (seeded) {
    client.setQueryData(queryKeys.identity.publicProfile('tutor-1'), {
      id: 'tutor-1',
      fullName: 'Ana Torres',
      career: 'Ingeniería en Sistemas',
      isTutor: true,
    });
  }
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/tutors/tutor-1']}>
        <Routes>
          <Route path="/tutors/:id" element={<PublicTutorProfilePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

export const Tutor: Story = { render: () => <Harness seeded /> };
