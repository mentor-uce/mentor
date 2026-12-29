import type { Meta, StoryObj } from '@storybook/react-vite';
import { FormInput } from './FormInput';

const meta = {
  title: 'Components/FormInput',
  component: FormInput,
  parameters: { layout: 'padded' },
  args: { label: 'Correo institucional', placeholder: 'nombre@uce.edu.ec', type: 'email' },
} satisfies Meta<typeof FormInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithHelper: Story = { args: { helperText: 'Usa tu cuenta @uce.edu.ec.' } };
export const WithError: Story = {
  args: { error: 'Ingresa un correo institucional válido.', defaultValue: 'nombre@gmail.com' },
};
export const Password: Story = { args: { label: 'Contraseña', type: 'password', placeholder: '••••••••' } };
