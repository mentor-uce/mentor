import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ServiceFormValues } from '@/ports';
import { ServiceForm } from './ServiceForm';

const FREE_ONLY = { maxHourlyPriceCents: 0, paidBookingsEnabled: false };
const PAID = { maxHourlyPriceCents: 1000, paidBookingsEnabled: true };

const EXISTING: ServiceFormValues = {
  subject: 'Physics',
  title: 'Física II · Mecánica',
  description: 'Cinemática, dinámica y energía con ejercicios resueltos.',
  modality: 'VIRTUAL',
  meetingPoint: '',
  durationMinutes: 60,
  hourlyPriceCents: 350,
};

/** Presses "Guardar cambios" once on mount so the story shows the validation errors. */
const SubmitOnMount = ({ children }: { children: ReactNode }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
  }, []);
  return <div ref={ref}>{children}</div>;
};

const meta = {
  title: 'Tutor/ServiceForm',
  component: ServiceForm,
  parameters: {
    docs: {
      description: {
        component:
          'Create / edit service form (Figma "Editar servicio"). Validated with the limits of ' +
          '`GET /settings/public`: the price is disabled while only free services can be published ' +
          'and capped by `maxHourlyPriceCents` otherwise. The meeting point is required only for ' +
          'in-person services and the duration must be between 15 and 180 minutes.',
      },
    },
  },
  decorators: [
    (Story) => (
      <div style={{ width: 390 }}>
        <Story />
      </div>
    ),
  ],
  args: {
    settings: FREE_ONLY,
    onSubmit: () => undefined,
    onCancel: () => undefined,
  },
  argTypes: {
    onSubmit: { action: 'submit' },
    onCancel: { action: 'cancel' },
  },
} satisfies Meta<typeof ServiceForm>;

export default meta;

type Story = StoryObj<typeof meta>;

/** New service, with the price disabled because only free services can be published today. */
export const Empty: Story = {};

/** Paid bookings enabled: the price field is editable and capped by the public settings. */
export const PaidBookingsEnabled: Story = { args: { settings: PAID } };

/** Editing an existing online service. */
export const Editing: Story = { args: { initial: EXISTING, settings: PAID } };

/** Editing an in-person service: the meeting point field is shown. */
export const InPerson: Story = {
  args: {
    initial: { ...EXISTING, modality: 'IN_PERSON', meetingPoint: 'Biblioteca, piso 2' },
    settings: PAID,
  },
};

/** The empty form submitted: every required field shows its error. */
export const WithErrors: Story = {
  render: (args) => (
    <SubmitOnMount>
      <ServiceForm {...args} />
    </SubmitOnMount>
  ),
};

/** Invalid values on an existing service: duration out of range and price above the maximum. */
export const InvalidValues: Story = {
  args: {
    initial: { ...EXISTING, durationMinutes: 400, hourlyPriceCents: 5000 },
    settings: PAID,
  },
  render: (args) => (
    <SubmitOnMount>
      <ServiceForm {...args} />
    </SubmitOnMount>
  ),
};

/** Saving: the buttons are disabled and "Guardar cambios" shows a spinner. */
export const Saving: Story = { args: { initial: EXISTING, settings: PAID, isSaving: true } };
