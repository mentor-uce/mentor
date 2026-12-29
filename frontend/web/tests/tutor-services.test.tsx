// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildMockTutorServices,
  PublicSettingsMockAdapter,
  TutorServicesMockAdapter,
} from '@/adapters/tutorServicesMockAdapter';
import {
  EMPTY_FORM,
  parsePriceToCents,
  toServiceFormValues,
  validateServiceForm,
} from '@/features/tutor-services/model/validateServiceForm';
import { MyServicesPage } from '@/pages/tutor/MyServicesPage';
import { ServiceFormPage } from '@/pages/tutor/ServiceFormPage';
import type { PublicSettings, TutorServicesPort } from '@/ports';

afterEach(() => cleanup());

const FREE_ONLY: PublicSettings = { maxHourlyPriceCents: 0, paidBookingsEnabled: false };
const PAID: PublicSettings = { maxHourlyPriceCents: 500, paidBookingsEnabled: true };
const VALID = {
  ...EMPTY_FORM,
  subject: 'Physics',
  title: 'Physics II',
  description: 'Kinematics, dynamics and energy with solved exercises.',
};

describe('validateServiceForm', () => {
  it('accepts a free virtual service with the required fields', () => {
    expect(validateServiceForm(VALID, FREE_ONLY)).toEqual({});
  });

  it('requires subject, title and description', () => {
    const errors = validateServiceForm(EMPTY_FORM, FREE_ONLY);
    expect(errors.subject).toBeDefined();
    expect(errors.title).toBeDefined();
    expect(errors.description).toBeDefined();
  });

  it('keeps title, subject, description and meeting point within the backend limits', () => {
    const errorsOf = (patch: object) => validateServiceForm({ ...VALID, ...patch }, FREE_ONLY);

    expect(errorsOf({ title: 'abcd' }).title).toBe('Escribe al menos 5 caracteres.');
    expect(errorsOf({ title: 'abcde' }).title).toBeUndefined();
    expect(errorsOf({ title: 'a'.repeat(80) }).title).toBeUndefined();
    expect(errorsOf({ title: 'a'.repeat(81) }).title).toBe('Máximo 80 caracteres.');

    expect(errorsOf({ subject: 'a' }).subject).toBe('Escribe al menos 2 caracteres.');
    expect(errorsOf({ subject: 'a'.repeat(120) }).subject).toBeUndefined();
    expect(errorsOf({ subject: 'a'.repeat(121) }).subject).toBe('Máximo 120 caracteres.');

    expect(errorsOf({ description: 'a'.repeat(19) }).description).toBe('Escribe al menos 20 caracteres.');
    expect(errorsOf({ description: 'a'.repeat(20) }).description).toBeUndefined();
    expect(errorsOf({ description: 'a'.repeat(1000) }).description).toBeUndefined();
    expect(errorsOf({ description: 'a'.repeat(1001) }).description).toBe('Máximo 1000 caracteres.');

    const inPerson = { modality: 'IN_PERSON' as const };
    expect(errorsOf({ ...inPerson, meetingPoint: 'a'.repeat(300) }).meetingPoint).toBeUndefined();
    expect(errorsOf({ ...inPerson, meetingPoint: 'a'.repeat(301) }).meetingPoint).toBe('Máximo 300 caracteres.');
  });

  it('requires a meeting point only for in-person services', () => {
    expect(validateServiceForm({ ...VALID, modality: 'IN_PERSON' }, FREE_ONLY).meetingPoint).toBeDefined();
    expect(
      validateServiceForm({ ...VALID, modality: 'IN_PERSON', meetingPoint: 'Library' }, FREE_ONLY),
    ).toEqual({});
    expect(validateServiceForm({ ...VALID, meetingPoint: '' }, FREE_ONLY).meetingPoint).toBeUndefined();
  });

  it('keeps the duration between 15 and 180 minutes', () => {
    for (const bad of ['14', '181', '', 'abc', '60.5']) {
      expect(validateServiceForm({ ...VALID, durationMinutes: bad }, FREE_ONLY).durationMinutes).toBeDefined();
    }
    for (const good of ['15', '60', '180']) {
      expect(validateServiceForm({ ...VALID, durationMinutes: good }, FREE_ONLY).durationMinutes).toBeUndefined();
    }
  });

  it('rejects a price while paid bookings are disabled', () => {
    expect(validateServiceForm({ ...VALID, price: '3,50' }, FREE_ONLY).price).toBe(
      'Por ahora solo se publican tutorías gratuitas.',
    );
  });

  it('enforces the maximum hourly price when paid bookings are enabled', () => {
    expect(validateServiceForm({ ...VALID, price: '5' }, PAID).price).toBeUndefined();
    expect(validateServiceForm({ ...VALID, price: '5,01' }, PAID).price).toBe(
      'El precio máximo por hora es $5,00.',
    );
    expect(validateServiceForm({ ...VALID, price: 'abc' }, PAID).price).toBeDefined();
  });

  it('parses prices to cents and drops the meeting point of virtual services', () => {
    expect(parsePriceToCents('$ 3,50')).toBe(350);
    expect(parsePriceToCents('4')).toBe(400);
    expect(parsePriceToCents('')).toBeNull();
    expect(
      toServiceFormValues({ ...VALID, meetingPoint: 'Library', price: '4' }).meetingPoint,
    ).toBe('');
  });
});

const Where: React.FC = () => <div data-testid="where">{useLocation().pathname}</div>;

function renderRoutes(
  initialPath: string,
  port: TutorServicesPort,
  settings: PublicSettings = FREE_ONLY,
) {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/tutor/services" element={<MyServicesPage port={port} />} />
          <Route
            path="/tutor/services/new"
            element={<ServiceFormPage port={port} settingsPort={new PublicSettingsMockAdapter(settings)} />}
          />
          <Route
            path="/tutor/services/:serviceId/edit"
            element={<ServiceFormPage port={port} settingsPort={new PublicSettingsMockAdapter(settings)} />}
          />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('MyServicesPage publish / pause switch (MEN-264)', () => {
  it('pauses a service optimistically and shows it as paused', async () => {
    const port = new TutorServicesMockAdapter();
    renderRoutes('/tutor/services', port);

    const toggle = await screen.findByRole('switch', { name: 'Pausar Física II · Mecánica' });
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);

    await waitFor(() =>
      expect(screen.getByRole('switch', { name: 'Publicar Física II · Mecánica' })).not.toBeChecked(),
    );
    await waitFor(async () => expect((await port.listMine())[0].status).toBe('PAUSED'));
  });

  it('rolls the switch back and warns when the API rejects the change', async () => {
    const port = new TutorServicesMockAdapter();
    port.setStatus = async () => {
      throw new Error('boom');
    };
    renderRoutes('/tutor/services', port);

    fireEvent.click(await screen.findByRole('switch', { name: 'Pausar Física II · Mecánica' }));

    expect(await screen.findByText('No se pudo cambiar el estado')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('switch', { name: 'Pausar Física II · Mecánica' })).toBeChecked(),
    );
  });
});

describe('MyServicesPage', () => {
  it('lists the services and filters them by the search text', async () => {
    renderRoutes('/tutor/services', new TutorServicesMockAdapter());

    expect(await screen.findByText('Física II · Mecánica')).toBeInTheDocument();
    expect(screen.getByText('Programación · Python')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Buscar en mis servicios'), { target: { value: 'cálculo' } });
    expect(screen.getByText('Cálculo I · Derivadas')).toBeInTheDocument();
    expect(screen.queryByText('Física II · Mecánica')).not.toBeInTheDocument();
  });

  it('has no publish / hide controls, because the API has no `active` flag', async () => {
    renderRoutes('/tutor/services', new TutorServicesMockAdapter());
    await screen.findByText('Física II · Mecánica');

    expect(screen.queryByRole('button', { name: /^Ocultar / })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Publicar Física/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Ocultos/ })).not.toBeInTheDocument();
  });

  it('shows the empty state and goes to the create form', async () => {
    renderRoutes('/tutor/services', new TutorServicesMockAdapter([]));
    fireEvent.click(await screen.findByRole('button', { name: 'Publicar mi primera tutoría' }));
    expect(await screen.findByRole('heading', { name: 'Nuevo servicio' })).toBeInTheDocument();
  });

  it('shows an error with a retry that loads the list', async () => {
    let calls = 0;
    const port = new TutorServicesMockAdapter();
    const flaky: TutorServicesPort = {
      listMine: () => (++calls <= 2 ? Promise.reject(new Error('boom')) : port.listMine()),
      getMine: (id) => port.getMine(id),
      create: (v) => port.create(v),
      update: (id, v) => port.update(id, v),
    };
    renderRoutes('/tutor/services', flaky);

    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Física II · Mecánica')).toBeInTheDocument();
  });

  it('opens the edit form of a service', async () => {
    renderRoutes('/tutor/services', new TutorServicesMockAdapter());
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Cálculo I · Derivadas' }));
    expect(await screen.findByLabelText('Título')).toHaveValue('Cálculo I · Derivadas');
    expect(screen.getByRole('heading', { name: 'Editar servicio' })).toBeInTheDocument();
  });
});

describe('ServiceFormPage', () => {
  it('shows the field errors and does not save an invalid form', async () => {
    const port = new TutorServicesMockAdapter();
    renderRoutes('/tutor/services/new', port);
    fireEvent.click(await screen.findByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByText('Escribe la materia.')).toBeInTheDocument();
    expect(screen.getByText('Escribe un título para la tutoría.')).toBeInTheDocument();
    expect(screen.getByText('Describe qué enseñarás.')).toBeInTheDocument();
    expect((await port.listMine()).length).toBe(5);
  });

  it('creates an in-person service with its meeting point and goes back to the list', async () => {
    const port = new TutorServicesMockAdapter();
    renderRoutes('/tutor/services/new', port);
    await screen.findByLabelText('Materia');

    expect(screen.queryByLabelText('Punto de encuentro')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Presencial' }));
    fireEvent.change(screen.getByLabelText('Materia'), { target: { value: 'Chemistry' } });
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Química general' } });
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Basic reactions and stoichiometry explained.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByText('Indica el punto de encuentro para la tutoría presencial.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Punto de encuentro'), { target: { value: 'Library, floor 2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByText('Física II · Mecánica')).toBeInTheDocument();
    const created = (await port.listMine())[0];
    expect(created).toMatchObject({
      title: 'Química general',
      modality: 'IN_PERSON',
      meetingPoint: 'Library, floor 2',
      durationMinutes: 60,
      hourlyPriceCents: null,
      freeSlotCount: 0,
    });
  });

  it('disables the price while only free services can be published', async () => {
    renderRoutes('/tutor/services/new', new TutorServicesMockAdapter());
    expect(await screen.findByLabelText('Precio por hora (opcional)')).toBeDisabled();
    expect(screen.getByText('Por ahora solo se publican tutorías gratuitas.')).toBeInTheDocument();
  });

  it('edits a service, saving the price and duration, when paid bookings are enabled', async () => {
    const port = new TutorServicesMockAdapter();
    renderRoutes('/tutor/services/00000000-0000-4000-8000-000000000301/edit', port, PAID);

    const price = await screen.findByLabelText('Precio por hora (opcional)');
    expect(price).toHaveValue('3,50');
    fireEvent.change(price, { target: { value: '6' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByText('El precio máximo por hora es $5,00.')).toBeInTheDocument();

    fireEvent.change(price, { target: { value: '4,5' } });
    fireEvent.change(screen.getByLabelText('Duración (minutos)'), { target: { value: '90' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(async () => {
      expect((await port.getMine('00000000-0000-4000-8000-000000000301')).hourlyPriceCents).toBe(450);
    });
    expect((await port.getMine('00000000-0000-4000-8000-000000000301')).sessionPriceCents).toBe(675);
    expect(await screen.findByRole('heading', { name: 'Mis servicios' })).toBeInTheDocument();
  });

  it('cancels back to the list without saving', async () => {
    const port = new TutorServicesMockAdapter();
    renderRoutes('/tutor/services/new', port);
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(await screen.findByRole('heading', { name: 'Mis servicios' })).toBeInTheDocument();
    expect((await port.listMine()).length).toBe(buildMockTutorServices().length);
  });

  it('shows a not-found message for a service that is not the tutor’s', async () => {
    renderRoutes('/tutor/services/unknown/edit', new TutorServicesMockAdapter());
    expect(await screen.findByText('No encontramos este servicio')).toBeInTheDocument();
  });

  it('keeps the form and shows an error when saving fails', async () => {
    const port = new TutorServicesMockAdapter();
    const failing: TutorServicesPort = {
      listMine: () => port.listMine(),
      getMine: (id) => port.getMine(id),
      create: () => Promise.reject(new Error('boom')),
      update: (id, v) => port.update(id, v),
    };
    renderRoutes('/tutor/services/new', failing);
    await screen.findByLabelText('Materia');
    fireEvent.change(screen.getByLabelText('Materia'), { target: { value: 'Math' } });
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Math I' } });
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Fundamentals of algebra and functions.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByText('No se pudo guardar el servicio. Inténtalo de nuevo.')).toBeInTheDocument();
    expect(screen.getByLabelText('Título')).toHaveValue('Math I');
  });
});
