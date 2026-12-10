// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildMockSlots,
  TutorScheduleMockAdapter,
} from '@/adapters/tutorScheduleMockAdapter';
import {
  buildMockTutorServices,
  TutorServicesMockAdapter,
} from '@/adapters/tutorServicesMockAdapter';
import {
  addDays,
  formatWeekLabel,
  groupByDay,
  startOfWeek,
  validateNewSlot,
} from '@/features/tutor-schedule/model/scheduleWeek';
import { TutorSchedulePage } from '@/pages/tutor/TutorSchedulePage';
import { SlotOverlapError, SlotReservedError } from '@/ports';
import type { TutorSchedulePort } from '@/ports';

afterEach(() => cleanup());

// Monday 7 December 2026, 07:00 local time.
const NOW = new Date(2026, 11, 7, 7, 0);
const WEEK = startOfWeek(NOW);
const PHYSICS_ID = buildMockTutorServices()[0].id;

function renderPage(port: TutorSchedulePort = new TutorScheduleMockAdapter(buildMockSlots(WEEK))) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <TutorSchedulePage port={port} servicesPort={new TutorServicesMockAdapter()} now={NOW} />
    </QueryClientProvider>,
  );
  return port;
}

describe('scheduleWeek model', () => {
  it('starts the week on Monday and labels it in Spanish', () => {
    expect(startOfWeek(new Date(2026, 11, 13)).getDate()).toBe(7);
    expect(formatWeekLabel(WEEK)).toBe('Semana del 7 al 13 de diciembre');
    expect(formatWeekLabel(new Date(2026, 10, 30))).toBe(
      'Semana del 30 de noviembre al 6 de diciembre',
    );
  });

  it('groups slots by day in start order', () => {
    const days = groupByDay(WEEK, buildMockSlots(WEEK));
    expect(days).toHaveLength(7);
    expect(days[0].slots.map((s) => s.status)).toEqual(['AVAILABLE', 'AVAILABLE', 'RESERVED']);
    expect(days[5].slots).toHaveLength(0);
    expect(addDays(WEEK, 6).getDate()).toBe(13);
  });

  it('requires service, date and time, and rejects past instants', () => {
    expect(validateNewSlot({ serviceId: '', date: '', time: '' }, NOW)).toEqual({
      serviceId: 'Elige el servicio.',
      date: 'Elige la fecha.',
      time: 'Elige la hora.',
    });
    expect(
      validateNewSlot({ serviceId: 'x', date: '2026-12-07', time: '06:00' }, NOW).date,
    ).toBe('Elige una fecha y hora futuras.');
    expect(validateNewSlot({ serviceId: 'x', date: '2026-12-08', time: '10:00' }, NOW)).toEqual({});
  });
});

describe('TutorScheduleMockAdapter', () => {
  it('rejects overlapping slots and reserved removals', async () => {
    const adapter = new TutorScheduleMockAdapter(buildMockSlots(WEEK));
    const mondayAt830 = new Date(2026, 11, 7, 8, 30).toISOString();
    await expect(
      adapter.add({ serviceId: PHYSICS_ID, startsAt: mondayAt830, durationMinutes: 60 }),
    ).rejects.toBeInstanceOf(SlotOverlapError);
    const reserved = (await adapter.list(WEEK, addDays(WEEK, 7))).find(
      (s) => s.status === 'RESERVED',
    );
    await expect(adapter.remove(reserved!.id)).rejects.toBeInstanceOf(SlotReservedError);
  });
});

describe('TutorSchedulePage', () => {
  it('shows the week with free and reserved slots', async () => {
    renderPage();
    expect(await screen.findByText('Lun 7')).toBeInTheDocument();
    expect(screen.getByText('Semana del 7 al 13 de diciembre')).toBeInTheDocument();
    expect(screen.getAllByText('Reservado').length).toBeGreaterThanOrEqual(2);
    // Only free slots can be removed: 5 free, 2 reserved.
    expect(screen.getAllByRole('button', { name: /Quitar horario/ })).toHaveLength(5);
  });

  it('removes a free slot', async () => {
    renderPage();
    const buttons = await screen.findAllByRole('button', { name: /Quitar horario/ });
    fireEvent.click(buttons[0]);
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: /Quitar horario/ })).toHaveLength(4),
    );
  });

  it('adds a slot and shows it in its week', async () => {
    renderPage();
    await screen.findByText('Lun 7');
    await screen.findByRole('option', { name: /Física II/ });
    fireEvent.change(screen.getByLabelText('Servicio'), { target: { value: PHYSICS_ID } });
    fireEvent.change(screen.getByLabelText('Fecha'), { target: { value: '2026-12-08' } });
    fireEvent.change(screen.getByLabelText('Hora'), { target: { value: '09:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Agregar horario' }));
    expect(await screen.findByText('09:00 – 10:00')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Quitar horario/ })).toHaveLength(6);
  });

  it('shows validation errors for an empty form and does not add anything', async () => {
    renderPage();
    await screen.findByText('Lun 7');
    fireEvent.click(screen.getByRole('button', { name: 'Agregar horario' }));
    expect(await screen.findByText('Elige el servicio.')).toBeInTheDocument();
    expect(screen.getByText('Elige la fecha.')).toBeInTheDocument();
    expect(screen.getByText('Elige la hora.')).toBeInTheDocument();
  });

  it('explains an overlapping slot', async () => {
    renderPage();
    await screen.findByRole('option', { name: /Física II/ });
    fireEvent.change(screen.getByLabelText('Servicio'), { target: { value: PHYSICS_ID } });
    fireEvent.change(screen.getByLabelText('Fecha'), { target: { value: '2026-12-07' } });
    fireEvent.change(screen.getByLabelText('Hora'), { target: { value: '08:30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Agregar horario' }));
    expect(
      await screen.findByText('Ese horario se cruza con otro espacio. Elige otra hora.'),
    ).toBeInTheDocument();
  });

  it('moves between weeks and shows the empty state', async () => {
    renderPage();
    await screen.findByText('Lun 7');
    fireEvent.click(screen.getByRole('button', { name: 'Semana siguiente' }));
    expect(await screen.findByText('Semana del 14 al 20 de diciembre')).toBeInTheDocument();
    expect(await screen.findByText(/No tienes horarios esta semana/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Semana anterior' }));
    expect(await screen.findByText('Lun 7')).toBeInTheDocument();
  });

  it('shows an error with retry when the schedule fails to load', async () => {
    const good = new TutorScheduleMockAdapter(buildMockSlots(WEEK));
    let calls = 0;
    const flaky: TutorSchedulePort = {
      list: (from, to) =>
        ++calls <= 2 ? Promise.reject(new Error('down')) : good.list(from, to),
      add: (v) => good.add(v),
      remove: (id) => good.remove(id),
    };
    renderPage(flaky);
    expect(
      await screen.findByText('No se pudo cargar tu horario', undefined, { timeout: 4000 }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Lun 7')).toBeInTheDocument();
  });
});
