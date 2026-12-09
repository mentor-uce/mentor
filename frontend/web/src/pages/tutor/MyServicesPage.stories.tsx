import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  buildMockTutorServices,
  TutorServicesMockAdapter,
} from '@/adapters/tutorServicesMockAdapter';
import type { TutorServicesPort } from '@/ports';
import { MyServicesPage } from './MyServicesPage';

const populated = new TutorServicesMockAdapter(buildMockTutorServices(), 300);
const empty = new TutorServicesMockAdapter([], 300);
/** Never resolves: keeps the page in its loading state. */
const loading: TutorServicesPort = {
  ...populated,
  listMine: () => new Promise(() => undefined),
} as TutorServicesPort;
const failing: TutorServicesPort = {
  ...populated,
  listMine: () => Promise.reject(new Error('Service unavailable')),
} as TutorServicesPort;

const meta = {
  title: 'Tutor/MyServicesPage',
  component: MyServicesPage,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Tutor "Mis servicios" screen (Figma): search, Todos / Publicados / Ocultos filters with ' +
          'counts, and one card per service with edit and publish / hide actions. ' +
          'Stories inject a mock `TutorServicesPort`, so no backend is needed. After saving the ' +
          'form the tutor returns here and sees the new or updated service in the list.',
      },
    },
  },
  decorators: [
    (Story) => {
      // A fresh client per story render keeps cached results from leaking between stories.
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      return (
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <Story />
          </MemoryRouter>
        </QueryClientProvider>
      );
    },
  ],
  args: { port: populated },
} satisfies Meta<typeof MyServicesPage>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Five services: four published and one hidden. */
export const Default: Story = {};

/** While the list loads. */
export const Loading: Story = { args: { port: loading } };

/** The tutor has not published anything yet. */
export const Empty: Story = { args: { port: empty } };

/** The request fails: error banner with a retry action. */
export const ErrorState: Story = { args: { port: failing } };

/** Mobile layout (390px), the one designed in Figma. */
export const Mobile: Story = {
  globals: { viewport: { value: 'mobileSm', isRotated: false } },
};
