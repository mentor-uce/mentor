import type { Meta, StoryObj } from '@storybook/react-vite';
import { buildMockServices } from '../model/serviceMocks';
import { ServiceCard } from './ServiceCard';

/** Fixed reference time so "Hoy"/"Mañana" labels are stable in Storybook. */
const NOW = new Date(2026, 11, 8, 9, 0, 0);
const [virtual, , inPerson, free] = buildMockServices(NOW);

const meta = {
  title: 'Catalog/ServiceCard',
  component: ServiceCard,
  parameters: {
    docs: {
      description: {
        component:
          'Tutoring service card used in the search results (Figma "Buscar tutorías"). ' +
          'Shows the tutor, subject, modality badge, next available slot and hourly price, ' +
          'with the "Solicitar tutoría" and "Ver perfil" actions.',
      },
    },
  },
  decorators: [
    (Story) => (
      <div style={{ width: 360 }}>
        <Story />
      </div>
    ),
  ],
  args: {
    service: virtual,
    now: NOW,
  },
  argTypes: {
    onRequest: { action: 'request' },
    onViewProfile: { action: 'viewProfile' },
  },
} satisfies Meta<typeof ServiceCard>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Online service with a slot today. */
export const Virtual: Story = {};

/** In-person service with a slot tomorrow. */
export const InPerson: Story = { args: { service: inPerson } };

/** Free service (no hourly price): shows "Gratis". */
export const Free: Story = { args: { service: free } };

/** The tutor has no upcoming slots. */
export const NoAvailableSlot: Story = {
  args: { service: { ...virtual, nextAvailableSlotAt: null } },
};

/** Tutor without a public name falls back to "Tutor". */
export const UnnamedTutor: Story = {
  args: { service: { ...virtual, tutor: { ...virtual.tutor, fullName: null } } },
};

/** Long title and subject are truncated or wrapped without breaking the layout. */
export const LongTitle: Story = {
  args: {
    service: {
      ...virtual,
      title: 'Advanced Calculus I · Limits, derivatives and applications for engineering students',
    },
  },
};
