import type { Meta, StoryObj } from '@storybook/react-vite';
import { AlertBanner } from './AlertBanner';
import { Button } from './Button';

const meta = {
  title: 'Components/AlertBanner',
  component: AlertBanner,
  parameters: { layout: 'padded' },
  args: {
    variant: 'info',
    message: 'Te enviamos un correo de verificación a tu cuenta institucional.',
  },
  argTypes: {
    variant: { control: 'select', options: ['success', 'warning', 'error', 'info'] },
  },
} satisfies Meta<typeof AlertBanner>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Info: Story = {};

export const Success: Story = {
  args: { variant: 'success', title: 'Correo verificado', message: 'Ya puedes usar todas las funciones.' },
};

export const Warning: Story = {
  args: { variant: 'warning', message: 'Verifica tu correo para continuar.' },
};

export const ErrorState: Story = {
  args: { variant: 'error', title: 'Enlace vencido', message: 'Solicita un nuevo correo de verificación.' },
};

export const WithAction: Story = {
  args: {
    variant: 'warning',
    message: 'Tu correo aún no está verificado.',
    action: <Button size="sm" variant="outline">Reenviar correo</Button>,
  },
};
