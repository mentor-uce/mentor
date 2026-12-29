// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { ServiceDetailMockAdapter, ServicesMockAdapter } from '@/adapters/servicesMockAdapter';
import { formatSlotDay, formatSlotRange } from '@/features/catalog/model/buildSearchParams';
import { buildMockSchedules, MOCK_SERVICES } from '@/features/catalog/model/serviceMocks';
import { ServiceDetailPage } from '@/pages/catalog/ServiceDetailPage';
import { ServiceSearchPage } from '@/pages/catalog/ServiceSearchPage';
import type { ServiceDetailPort } from '@/ports';

afterEach(() => cleanup());

const NOW = new Date(2026, 11, 7, 9, 0);
const VIRTUAL = MOCK_SERVICES[0];
const IN_PERSON = { ...MOCK_SERVICES[2], meetingPoint: 'Library, floor 2' };

const Where: React.FC = () => <div data-testid="where">{useLocation().pathname}</div>;

function renderDetail(port: ServiceDetailPort, serviceId: string, onRequest = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/search/${serviceId}`]}>
        <Routes>
          <Route
            path="/search/:serviceId"
            element={<ServiceDetailPage port={port} now={NOW} onRequest={onRequest} />}
          />
          <Route path="/search" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return onRequest;
}

it('shows the service information and its slots, and requests the chosen one', async () => {
  const onRequest = renderDetail(new ServiceDetailMockAdapter([VIRTUAL, IN_PERSON]), VIRTUAL.id);

  expect(await screen.findByRole('heading', { name: VIRTUAL.title })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: VIRTUAL.tutor.fullName as string })).toHaveAttribute(
    'href',
    `/tutors/${VIRTUAL.tutor.id}`,
  );
  expect(screen.getByText(new RegExp(`· ${VIRTUAL.subject}`))).toBeInTheDocument();
  expect(screen.getByText('Online')).toBeInTheDocument();
  expect(screen.getByText('60 minutos')).toBeInTheDocument();
  expect(screen.getByText('$4,00 por sesión')).toBeInTheDocument();
  expect(screen.queryByText('Punto de encuentro')).not.toBeInTheDocument();

  const request = screen.getByRole('button', { name: 'Solicitar tutoría' });
  expect(request).toBeDisabled();

  const [first, second] = buildMockSchedules(VIRTUAL);
  const firstButton = await screen.findByRole('button', {
    name: `${formatSlotDay(first.startsAt, NOW)}, ${formatSlotRange(first.startsAt, first.endsAt)}`,
  });
  const reserved = screen.getByRole('button', {
    name: `${formatSlotDay(second.startsAt, NOW)}, ${formatSlotRange(second.startsAt, second.endsAt)} · Reservado`,
  });
  expect(reserved).toBeDisabled();

  fireEvent.click(firstButton);
  expect(firstButton).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(request);
  expect(onRequest).toHaveBeenCalledWith(VIRTUAL, first);
});

it('shows the meeting point of in-person services and "Gratis" for free ones', async () => {
  renderDetail(new ServiceDetailMockAdapter([{ ...IN_PERSON, sessionPriceCents: 0 }]), IN_PERSON.id);
  expect(await screen.findByText('Presencial')).toBeInTheDocument();
  expect(screen.getByText('Library, floor 2')).toBeInTheDocument();
  expect(screen.getByText('Gratis')).toBeInTheDocument();
});

it('explains when the service has no slots', async () => {
  const noSlots = { ...VIRTUAL, nextAvailableSlotAt: null };
  renderDetail(new ServiceDetailMockAdapter([noSlots]), noSlots.id);
  expect(await screen.findByText('Este tutor aún no tiene horarios disponibles.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Solicitar tutoría' })).toBeDisabled();
});

it('shows a not-found message with a link back to the search for an unknown service', async () => {
  renderDetail(new ServiceDetailMockAdapter([VIRTUAL]), 'does-not-exist');
  expect(await screen.findByText('No encontramos esta tutoría')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: '← Volver a la búsqueda' }));
  expect(await screen.findByTestId('where')).toHaveTextContent('/search');
});

it('shows an error with retry when the service fails to load', async () => {
  const getById = vi
    .fn()
    .mockRejectedValueOnce(new Error('boom'))
    .mockRejectedValueOnce(new Error('boom'))
    .mockResolvedValue(VIRTUAL);
  const port: ServiceDetailPort = {
    getById,
    listSchedules: new ServiceDetailMockAdapter([VIRTUAL]).listSchedules.bind(
      new ServiceDetailMockAdapter([VIRTUAL]),
    ),
  };
  renderDetail(port, VIRTUAL.id);
  expect(await screen.findByText('No se pudo cargar la tutoría')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(await screen.findByRole('heading', { name: VIRTUAL.title })).toBeInTheDocument();
});

it('keeps slots in the API order and labels their days', () => {
  expect(formatSlotDay(new Date(2026, 11, 7, 16).toISOString(), NOW)).toBe('Hoy');
  expect(formatSlotDay(new Date(2026, 11, 8, 10).toISOString(), NOW)).toBe('Mañana');
  expect(formatSlotDay(new Date(2026, 11, 10, 9).toISOString(), NOW)).toBe('Jue 10/12');
  expect(formatSlotRange(new Date(2026, 11, 7, 16).toISOString(), new Date(2026, 11, 7, 17, 30).toISOString())).toBe('16:00 – 17:30');
  const slots = buildMockSchedules(VIRTUAL);
  expect(slots.map((s) => s.startsAt)).toEqual([...slots.map((s) => s.startsAt)].sort());
  expect(slots.every((s) => s.serviceId === VIRTUAL.id)).toBe(true);
});

it('opens the service detail from the "Ver perfil" button of a search result', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/search']}>
        <Routes>
          <Route path="/search" element={<ServiceSearchPage port={new ServicesMockAdapter()} now={NOW} />} />
          <Route path="/search/:serviceId" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.click((await screen.findAllByRole('button', { name: 'Ver perfil' }))[0]);
  expect(await screen.findByTestId('where')).toHaveTextContent(/^\/search\/.+/);
});
