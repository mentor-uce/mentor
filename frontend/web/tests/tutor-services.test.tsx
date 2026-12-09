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
  description: 'Mechanics',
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

describe('MyServicesPage', () => {
  it('lists the services with their status counts and filters them', async () => {
    renderRoutes('/tutor/services', new TutorServicesMockAdapter());

    expect(await screen.findByText('Física II · Mecánica')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Todos (5)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publicados (4)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ocultos (1)' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ocultos (1)' }));
    expect(screen.getByText('Programación · Python')).toBeInTheDocument();
    expect(screen.queryByText('Física II · Mecánica')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Todos (5)' }));
    fireEvent.change(screen.getByLabelText('Buscar en mis servicios'), { target: { value: 'cálculo' } });
    expect(screen.getByText('Cálculo I · Derivadas')).toBeInTheDocument();
    expect(screen.queryByText('Física II · Mecánica')).not.toBeInTheDocument();
  });

  it('hides and publishes a service', async () => {
    renderRoutes('/tutor/services', new TutorServicesMockAdapter());
    await screen.findByText('Física II · Mecánica');

    fireEvent.click(screen.getByRole('button', { name: 'Ocultar Física II · Mecánica' }));
    expect(await screen.findByRole('button', { name: 'Ocultos (2)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publicar Física II · Mecánica' })).toBeInTheDocument();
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
      setActive: (id, a) => port.setActive(id, a),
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
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Reactions' } });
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
      active: true,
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
      setActive: (id, a) => port.setActive(id, a),
    };
    renderRoutes('/tutor/services/new', failing);
    await screen.findByLabelText('Materia');
    fireEvent.change(screen.getByLabelText('Materia'), { target: { value: 'Math' } });
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Math I' } });
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Basics' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByText('No se pudo guardar el servicio. Inténtalo de nuevo.')).toBeInTheDocument();
    expect(screen.getByLabelText('Título')).toHaveValue('Math I');
  });
});
