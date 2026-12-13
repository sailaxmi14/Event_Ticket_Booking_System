import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';
import Navbar from '../components/Navbar.jsx';
import AdminDashboardPage from '../pages/admin/AdminDashboardPage.jsx';

const { auth } = vi.hoisted(() => ({
  auth: {
    isAuthenticated: true,
    user: null,
    logout: vi.fn(),
  },
}));

vi.mock('../context/AuthContext.jsx', () => ({
  AuthProvider: ({ children }) => children,
  useAuth: () => auth,
}));

vi.mock('../services/eventService.js', () => ({
  getUpcomingEvents: vi.fn().mockResolvedValue([]),
  searchEvents: vi.fn().mockResolvedValue([]),
  bookEvent: vi.fn(),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  deleteEvent: vi.fn(),
  addSeats: vi.fn(),
}));

vi.mock('../services/api.js', () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: { users: [], bookings: [] } }),
  },
}));

afterEach(() => {
  cleanup();
  window.history.replaceState({}, '', '/');
});

function setUser(role) {
  auth.user = {
    id: `${role}-1`,
    name: role === 'admin' ? 'Morgan Admin' : 'Avery Customer',
    email: `${role}@example.com`,
    role,
  };
}

describe('admin customer and booking navigation', () => {
  it('shows the complete admin navigation without a generic Admin link', () => {
    setUser('admin');
    const { unmount } = render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/admin');
    expect(screen.getByRole('link', { name: 'Manage Events' })).toHaveAttribute('href', '/admin/events');
    expect(screen.getByRole('link', { name: 'Manage Users' })).toHaveAttribute('href', '/admin/users');
    expect(screen.getByRole('link', { name: 'All Bookings' })).toHaveAttribute('href', '/admin/bookings');
    expect(screen.getByRole('button', { name: 'Logout' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Admin', exact: true })).not.toBeInTheDocument();

    unmount();
    setUser('customer');
    render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Events' })).toHaveAttribute('href', '/events');
    expect(screen.getByRole('link', { name: 'My bookings' })).toHaveAttribute('href', '/my-bookings');
    expect(screen.queryByRole('link', { name: 'Manage Users' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'All Bookings' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Dashboard' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Manage Events' })).not.toBeInTheDocument();
  });

  it('highlights only the current admin navigation destination', () => {
    setUser('admin');
    const { unmount } = render(
      <MemoryRouter initialEntries={['/admin/events']}>
        <Navbar />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Manage Events' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current', 'page');

    unmount();
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Navbar />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Manage Events' })).not.toHaveAttribute('aria-current', 'page');
  });

  it('keeps the admin navigation layout able to wrap on narrow screens', () => {
    setUser('admin');
    render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>,
    );

    expect(screen.getByRole('navigation')).toHaveClass('flex-wrap');
  });

  it('offers dashboard cards to each existing admin page and preserves the welcome message', () => {
    setUser('admin');
    render(
      <MemoryRouter>
        <AdminDashboardPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Hey Morgan, welcome to EventHub! 👋' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Manage Events/ })).toHaveAttribute('href', '/admin/events');
    expect(screen.getByRole('link', { name: /Manage Users/ })).toHaveAttribute('href', '/admin/users');
    expect(screen.getByRole('link', { name: /All Bookings/ })).toHaveAttribute('href', '/admin/bookings');
  });

  it.each([
    ['/admin/users', 'Manage users'],
    ['/admin/bookings', 'All bookings'],
  ])('allows an administrator to open %s directly', async (path, heading) => {
    setUser('admin');
    window.history.replaceState({}, '', path);

    render(<App />);

    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
  });

  it.each(['/admin/users', '/admin/bookings'])('keeps customer access out of %s', async (path) => {
    setUser('customer');
    window.history.replaceState({}, '', path);

    render(<App />);

    expect(await screen.findByText('Discover')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Manage users' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'All bookings' })).not.toBeInTheDocument();
  });
});
