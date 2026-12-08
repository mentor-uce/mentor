import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from './Badge';

const meta = {
  title: 'Atoms/Badge',
  component: Badge,
  args: {
    children: 'Confirmada',
    variant: 'confirmed',
    showDot: true,
  },
  argTypes: {
    variant: {
      control: 'select',
      options: ['confirmed', 'pending', 'error', 'info', 'neutral'],
    },
  },
} satisfies Meta<typeof Badge>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Confirmed: Story = {};

export const Pending: Story = { args: { variant: 'pending', children: 'Pendiente' } };

export const Cancelled: Story = { args: { variant: 'error', children: 'Cancelada' } };
