// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ServicesMockAdapter } from '@/adapters/servicesMockAdapter';
import { buildSearchParams, formatNextSlot, formatPriceCents, periodToUtcRange } from '@/features/catalog/model/buildSearchParams';
import { MOCK_SERVICES, paginateMock } from '@/features/catalog/model/serviceMocks';
import { ServiceSearchPage } from '@/pages/catalog/ServiceSearchPage';
import type { ServicesPort } from '@/ports';

afterEach(() => cleanup());

function renderPage(port: ServicesPort) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ServiceSearchPage port={port} />
    </QueryClientProvider>,
  );
}

it('maps UI filters to the GET /services contract parameters', () => {
  const p = buildSearchParams({ q: ' calculus ', modality: 'VIRTUAL', price: 'UP_TO_4', minRating: 4.5, sort: 'ratingAverage,desc' });
  expect(p.get('q')).toBe('calculus');
  expect(p.get('modality')).toBe('VIRTUAL');
  expect(p.get('maxPriceCents')).toBe('400');
  expect(p.get('minRating')).toBe('4.5');
  expect(p.get('page')).toBe('0');
  expect(p.get('size')).toBe('20');
  expect(buildSearchParams({ price: 'FREE' }).get('maxPriceCents')).toBe('0');
  expect(buildSearchParams({ price: 'UP_TO_8' }).get('maxPriceCents')).toBe('800');
  expect(buildSearchParams({}).has('availableFrom')).toBe(false);
});

it('converts a day period to a UTC range using the user offset (Ecuador UTC-5)', () => {
  expect(periodToUtcRange('AFTERNOON', new Date('2026-12-08T00:00:00Z'), -300)).toEqual({
    availableFrom: '2026-12-08T17:00:00Z',
    availableTo: '2026-12-08T23:00:00Z',
  });
});

it('formats prices from backend cents and the next free slot', () => {
  expect(formatPriceCents(0)).toBe('Free');
  expect(formatPriceCents(400)).toBe('$4.00');
  const now = new Date(2026, 11, 7, 10, 0);
  expect(formatNextSlot(new Date(2026, 11, 7, 16, 0).toISOString(), now)).toBe('Today · 16:00');
  expect(formatNextSlot(new Date(2026, 11, 8, 10, 0).toISOString(), now)).toBe('Tomorrow · 10:00');
  expect(formatNextSlot(new Date(2026, 11, 10, 9, 0).toISOString(), now)).toBe('Thu · 09:00');
  expect(formatNextSlot(null, now)).toBe('No slots');
  const page = paginateMock(MOCK_SERVICES, 1, 4);
  expect(page.content).toHaveLength(2);
  expect(page.totalPages).toBe(2);
  expect(paginateMock(MOCK_SERVICES, 5, 4).content).toHaveLength(0);
});

it('shows the six Figma results with hourly price, free label and both actions', async () => {
  renderPage(new ServicesMockAdapter());
  expect(await screen.findByText('Showing 6 tutoring services with free slots')).toBeInTheDocument();
  expect(screen.getByText('Calculus I · Derivatives')).toBeInTheDocument();
  expect(screen.getAllByText('$4.00 / hour')).toHaveLength(2);
  expect(screen.getAllByText('Free')).toHaveLength(2); // price chip + free card
  expect(screen.getByText('4.9 · 32 reviews')).toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: 'Request tutoring' })).toHaveLength(6);
  expect(screen.getAllByRole('button', { name: 'View profile' })).toHaveLength(6);
});

it('applies filters only after "Apply filters" and clears them with "Clear"', async () => {
  renderPage(new ServicesMockAdapter());
  await screen.findByText('Showing 6 tutoring services with free slots');
  fireEvent.click(screen.getByRole('button', { name: 'In person' }));
  expect(screen.getByText('Showing 6 tutoring services with free slots')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
  expect(await screen.findByText('Showing 2 tutoring services with free slots')).toBeInTheDocument();
  expect(screen.getByText('Linear algebra')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(await screen.findByText('Showing 6 tutoring services with free slots')).toBeInTheDocument();
});

it('filters by hourly price cap and minimum rating together', async () => {
  renderPage(new ServicesMockAdapter());
  await screen.findByText('Showing 6 tutoring services with free slots');
  fireEvent.click(screen.getByRole('button', { name: 'Up to $4' }));
  fireEvent.click(screen.getByRole('button', { name: '4.5 or more' }));
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
  expect(await screen.findByText('Showing 5 tutoring services with free slots')).toBeInTheDocument();
  expect(screen.queryByText('Calculus II · Integrals')).not.toBeInTheDocument();
});

it('shows the empty state for a search without results', async () => {
  renderPage(new ServicesMockAdapter());
  await screen.findByText('Showing 6 tutoring services with free slots');
  fireEvent.change(screen.getByLabelText('Search tutoring'), { target: { value: 'zzz-no-match' } });
  expect(await screen.findByText('No tutoring found')).toBeInTheDocument();
});

it('shows a recoverable error state', async () => {
  const failing: ServicesPort = {
    search: vi.fn().mockRejectedValue(new Error('boom')),
    listSubjects: vi.fn().mockResolvedValue([]),
  };
  renderPage(failing);
  expect(await screen.findByText('We could not load the tutoring services')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
});

it('paginates results when there is more than one page', async () => {
  const many = Array.from({ length: 8 }, (_, i) => ({ ...MOCK_SERVICES[0], id: `id-${i}`, title: `Service ${i}` }));
  renderPage(new ServicesMockAdapter(many));
  expect(await screen.findByText('Page 1 of 2')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(await screen.findByText('Page 2 of 2')).toBeInTheDocument();
});
