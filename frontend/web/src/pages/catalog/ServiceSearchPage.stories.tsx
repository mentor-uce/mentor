import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { ServicesMockAdapter } from '@/adapters/servicesMockAdapter';
import { buildMockServices } from '@/features/catalog/model/serviceMocks';
import type { ServicesPort } from '@/ports';
import { ServiceSearchPage } from './ServiceSearchPage';

/** Fixed reference time so "Hoy"/"Mañana" labels are stable in Storybook. */
const NOW = new Date(2026, 11, 8, 9, 0, 0);

const populated: ServicesPort = new ServicesMockAdapter(buildMockServices(NOW), 300);
const empty: ServicesPort = new ServicesMockAdapter([], 300);
/** Never resolves: keeps the page in its loading state. */
const loading: ServicesPort = { search: () => new Promise(() => undefined) };
const failing: ServicesPort = {
  search: () => Promise.reject(new Error('Service unavailable')),
};

const meta = {
  title: 'Catalog/ServiceSearchPage',
  component: ServiceSearchPage,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Tutoring search page (Figma "Buscar tutorías"): search box, filters, sorted results ' +
          'grid and pagination, with explicit loading, empty and error states. ' +
          'Stories inject a mock `ServicesPort`, so no backend is needed.',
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
  args: { port: populated, now: NOW },
} satisfies Meta<typeof ServiceSearchPage>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Results grid with the six mock services. */
export const Default: Story = {};

/** Skeleton/spinner while the first page loads. */
export const Loading: Story = { args: { port: loading } };

/** No service matches the search. */
export const Empty: Story = { args: { port: empty } };

/** The request fails: error banner with a retry action. */
export const ErrorState: Story = { args: { port: failing } };

/** Mobile layout (390px). */
export const Mobile: Story = {
  globals: { viewport: { value: 'mobileSm', isRotated: false } },
};
