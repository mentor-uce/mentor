// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ServicesMockAdapter } from '@/adapters/servicesMockAdapter';
import { MOCK_SERVICES } from '@/features/catalog/model/serviceMocks';
import { AuthenticatedShellLayout } from '@/layouts/AuthenticatedShellLayout';
import { ServiceSearchPage } from '@/pages/catalog/ServiceSearchPage';
import { BottomNavigation, TopNavbar } from '@/shared/ui';
import type { SidebarNavItem } from '@/shared/ui';

// The shell reads the session from Keycloak; the tests only need the roles.
let mockRoles: string[] = ['STUDENT'];
vi.mock('@/features/identity', () => ({
  useAuth: () => ({
    user: { fullName: 'Sarith Mijal', email: 'sarith@uce.edu.ec', roles: mockRoles, career: 'Ingeniería' },
    hasRole: (role: string) => mockRoles.includes(role),
    logout: vi.fn(),
    logoutErrorMessage: null,
  }),
}));

afterEach(() => cleanup());

const ITEMS: SidebarNavItem[] = [
  { id: 'dashboard', label: 'Inicio', href: '/dashboard', shortLabel: 'Inicio' },
  { id: 'search', label: 'Buscar tutorías', href: '/search', shortLabel: 'Buscar' },
  { id: 'profile', label: 'Mi perfil', href: '/profile' },
];

function renderShell(path: string, roles: string[] = ['STUDENT']) {
  mockRoles = roles;
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<AuthenticatedShellLayout />}>
          <Route path="/dashboard" element={<p>Pantalla inicio</p>} />
          <Route path="/search" element={<p>Pantalla búsqueda</p>} />
          <Route path="/profile" element={<p>Pantalla perfil</p>} />
          <Route path="/tutor/*" element={<p>Pantalla tutor</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('BottomNavigation', () => {
  it('lists the items using the short label when there is one', () => {
    render(<BottomNavigation items={ITEMS} activeItemId="search" />);
    const nav = screen.getByRole('navigation', { name: 'Navegación inferior' });
    expect(within(nav).getAllByRole('link').map((l) => l.textContent)).toEqual([
      'Inicio',
      'Buscar',
      'Mi perfil',
    ]);
  });

  it('marks only the active item as the current page', () => {
    render(<BottomNavigation items={ITEMS} activeItemId="search" />);
    expect(screen.getByRole('link', { name: 'Buscar' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Inicio' })).not.toHaveAttribute('aria-current');
  });

  it('navigates through the callback instead of reloading the page', () => {
    const onNavigate = vi.fn();
    render(<BottomNavigation items={ITEMS} activeItemId="dashboard" onNavigate={onNavigate} />);
    const prevented = !fireEvent.click(screen.getByRole('link', { name: 'Mi perfil' }));
    expect(prevented).toBe(true);
    expect(onNavigate).toHaveBeenCalledWith(ITEMS[2]);
  });

  it('is only for mobile and keeps clear of the system bars', () => {
    render(<BottomNavigation items={ITEMS} activeItemId="dashboard" />);
    const cls = screen.getByRole('navigation', { name: 'Navegación inferior' }).className;
    expect(cls).toContain('tablet:hidden');
    expect(cls).toContain('fixed');
    expect(cls).toContain('safe-area-inset-bottom');
    expect(cls).toContain('safe-area-inset-left');
    expect(cls).toContain('safe-area-inset-right');
  });
});

describe('AuthenticatedShellLayout navigation', () => {
  it('highlights "Buscar tutorías" on /search in the sidebar and in the bottom bar', () => {
    renderShell('/search');
    const bottom = screen.getByRole('navigation', { name: 'Navegación inferior' });
    expect(within(bottom).getByRole('link', { name: 'Buscar' })).toHaveAttribute('aria-current', 'page');
    const side = screen.getByRole('navigation', { name: 'Navegación principal' });
    expect(within(side).getByRole('link', { name: 'Buscar tutorías' })).toHaveAttribute('aria-current', 'page');
    expect(within(side).getByRole('link', { name: 'Inicio' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('heading', { level: 2, name: 'Buscar tutorías' })).toBeInTheDocument();
  });

  it('shows Inicio, Buscar and Perfil to a student', () => {
    renderShell('/dashboard');
    const bottom = screen.getByRole('navigation', { name: 'Navegación inferior' });
    expect(within(bottom).getAllByRole('link').map((l) => l.textContent)).toEqual([
      'Inicio',
      'Buscar',
      'Perfil',
    ]);
  });

  it('adds Tutor and Admin to the bar for those roles', () => {
    renderShell('/tutor/services', ['STUDENT', 'TUTOR', 'ADMIN']);
    const bottom = screen.getByRole('navigation', { name: 'Navegación inferior' });
    expect(within(bottom).getAllByRole('link').map((l) => l.textContent)).toEqual([
      'Inicio',
      'Buscar',
      'Perfil',
      'Servicios',
      'Horario',
      'Tutor',
      'Admin',
    ]);
    // /tutor/services highlights its own entry, not the generic tutor panel.
    expect(within(bottom).getByRole('link', { name: 'Servicios' })).toHaveAttribute('aria-current', 'page');
    expect(within(bottom).getByRole('link', { name: 'Tutor' })).not.toHaveAttribute('aria-current');
  });

  it('links a tutor to "Mis servicios" and "Mi horario" from the sidebar', () => {
    renderShell('/dashboard', ['STUDENT', 'TUTOR']);
    const side = screen.getByRole('navigation', { name: 'Navegación principal' });
    expect(within(side).getByRole('link', { name: 'Mis servicios' })).toHaveAttribute('href', '/tutor/services');
    expect(within(side).getByRole('link', { name: 'Mi horario' })).toHaveAttribute('href', '/tutor/schedule');
  });

  it('hides the tutor links from a student', () => {
    renderShell('/dashboard');
    const side = screen.getByRole('navigation', { name: 'Navegación principal' });
    expect(within(side).queryByRole('link', { name: 'Mis servicios' })).not.toBeInTheDocument();
    expect(within(side).queryByRole('link', { name: 'Mi horario' })).not.toBeInTheDocument();
  });

  it('changes screen from the bottom bar', () => {
    renderShell('/dashboard');
    const bottom = screen.getByRole('navigation', { name: 'Navegación inferior' });
    fireEvent.click(within(bottom).getByRole('link', { name: 'Perfil' }));
    expect(screen.getByText('Pantalla perfil')).toBeInTheDocument();
    expect(within(bottom).getByRole('link', { name: 'Perfil' })).toHaveAttribute('aria-current', 'page');
  });

  it('leaves room under the content for the bottom bar on mobile only', () => {
    renderShell('/dashboard');
    const main = screen.getByRole('main');
    expect(main.className).toContain('pb-20');
    expect(main.className).toContain('tablet:p-8');
  });

  it('hides the email badge on mobile so the top bar fits in 390px', () => {
    renderShell('/dashboard');
    const badge = screen.getByText('sarith@uce.edu.ec');
    expect(badge.className).toContain('hidden');
    expect(badge.className).toContain('tablet:inline-flex');
  });
});

describe('TopNavbar', () => {
  it('keeps the logout button named when only its icon fits on mobile', () => {
    const onLogout = vi.fn();
    render(<TopNavbar title="Inicio" onLogout={onLogout} />);
    const button = screen.getByRole('button', { name: 'Cerrar sesión' });
    expect(within(button).getByText('Cerrar sesión').className).toContain('hidden tablet:inline');
    fireEvent.click(button);
    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});

describe('Catalog on mobile and desktop windows', () => {
  function renderSearch() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <ServiceSearchPage port={new ServicesMockAdapter(MOCK_SERVICES, 0)} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  it('names the filters button on mobile instead of showing only a number', () => {
    renderSearch();
    const button = screen.getByRole('button', { name: /Filtros \(0 activos\)/ });
    expect(button).toHaveTextContent('Filtros');
    fireEvent.click(screen.getByRole('button', { name: 'Online' }));
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
    expect(screen.getByRole('button', { name: /Filtros \(1 activos\)/ })).toHaveTextContent('Filtros (1)');
  });

  it('uses one column until the 1280px window and two from there', async () => {
    renderSearch();
    const list = (await screen.findAllByRole('listitem'))[0].parentElement as HTMLElement;
    expect(list.className).toContain('desktop:grid-cols-2');
    expect(list.className).not.toContain('tablet:grid-cols-2');
  });

  it('never splits the price of a card across two lines', async () => {
    renderSearch();
    const price = (await screen.findAllByText(/\/ hora$/))[0];
    expect(price.className).toContain('whitespace-nowrap');
  });
});
