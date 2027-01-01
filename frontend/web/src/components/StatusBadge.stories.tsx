import type { Meta, StoryObj } from '@storybook/react-vite';
import { StatusBadge } from './StatusBadge';

const meta = {
  title: 'Components/StatusBadge',
  component: StatusBadge,
  args: { variant: 'confirmed', children: 'Verificado', showDot: true },
  argTypes: {
    variant: { control: 'select', options: ['confirmed', 'pending', 'error', 'info'] },
  },
} satisfies Meta<typeof StatusBadge>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Confirmed: Story = {};
export const Pending: Story = { args: { variant: 'pending', children: 'Pendiente de verificación' } };
export const ErrorState: Story = { args: { variant: 'error', children: 'Enlace vencido' } };
export const Info: Story = { args: { variant: 'info', children: 'Información' } };
export const WithoutDot: Story = { args: { showDot: false } };
