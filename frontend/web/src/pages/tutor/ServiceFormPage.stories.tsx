import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactElement } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  PublicSettingsMockAdapter,
  TutorServicesMockAdapter,
} from '@/adapters/tutorServicesMockAdapter';
import type { PublicSettingsPort, TutorServicesPort } from '@/ports';
import { ServiceFormPage } from './ServiceFormPage';

const port: TutorServicesPort = new TutorServicesMockAdapter(undefined, 300);
const freeOnly: PublicSettingsPort = new PublicSettingsMockAdapter();
const paid: PublicSettingsPort = new PublicSettingsMockAdapter({
  maxHourlyPriceCents: 1000,
  paidBookingsEnabled: true,
});
const EXISTING_ID = '00000000-0000-4000-8000-000000000301';

/** Mounts the page on its real route so `useParams` and the back navigation work. */
const withRoute =
  (path: string) =>
  (Story: () => ReactElement) => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return (
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/tutor/services/new" element={<Story />} />
            <Route path="/tutor/services/:serviceId/edit" element={<Story />} />
            <Route path="/tutor/services" element={<p>Mis servicios</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );
  };

const meta = {
  title: 'Tutor/ServiceFormPage',
  component: ServiceFormPage,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Create (`/tutor/services/new`) or edit (`/tutor/services/:serviceId/edit`) a service. ' +
          'Saving returns the tutor to "Mis servicios"; a service that is not the tutor\'s shows ' +
          'a not-found message.',
      },
    },
  },
  args: { port, settingsPort: freeOnly },
} satisfies Meta<typeof ServiceFormPage>;

export default meta;

type Story = StoryObj<typeof meta>;

/** New service while only free services can be published. */
export const Create: Story = { decorators: [withRoute('/tutor/services/new')] };

/** New service with paid bookings enabled. */
export const CreatePaid: Story = {
  args: { settingsPort: paid },
  decorators: [withRoute('/tutor/services/new')],
};

/** Editing one of the tutor's services. */
export const Edit: Story = {
  args: { settingsPort: paid },
  decorators: [withRoute(`/tutor/services/${EXISTING_ID}/edit`)],
};

/** The service does not exist or is not the tutor's. */
export const NotFound: Story = {
  decorators: [withRoute('/tutor/services/unknown/edit')],
};
