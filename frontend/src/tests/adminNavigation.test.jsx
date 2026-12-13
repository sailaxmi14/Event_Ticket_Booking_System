import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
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
  vi.clearAllMocks();
  auth.isAuthenticated = true;
  auth.user = null;
});

function setUser(role) {
  auth.isAuthenticated = true;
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

  it('keeps desktop navigation horizontal and provides responsive mobile controls', () => {
    setUser('admin');
    render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>,
    );

    expect(screen.getByRole('navigation', { name: 'Primary navigation' })).toHaveClass('hidden', 'md:flex');
    expect(screen.getByRole('button', { name: 'Open navigation menu' })).toHaveClass('md:hidden');
    expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).not.toBeInTheDocument();
  });

  it('opens and closes the mobile menu with accessible state and Escape support', async () => {
    const user = userEvent.setup();
    setUser('admin');
    render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>,
    );

    const openButton = screen.getByRole('button', { name: 'Open navigation menu' });
    expect(openButton).toHaveAttribute('aria-expanded', 'false');
    expect(openButton).toHaveAttribute('aria-controls', 'mobile-navigation-menu');

    await user.click(openButton);
    const closeButton = screen.getByRole('button', { name: 'Close navigation menu' });
    expect(closeButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('navigation', { name: 'Mobile navigation' })).toHaveClass('md:hidden');

    await user.click(closeButton);
    expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open navigation menu' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows role-specific admin and customer links in the mobile menu and closes after selection', async () => {
    const user = userEvent.setup();
    setUser('admin');
    const { rerender } = render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    let mobileNavigation = within(screen.getByRole('navigation', { name: 'Mobile navigation' }));
    expect(mobileNavigation.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/admin');
    expect(mobileNavigation.getByRole('link', { name: 'Manage Events' })).toHaveAttribute('href', '/admin/events');
    expect(mobileNavigation.getByRole('link', { name: 'Manage Users' })).toHaveAttribute('href', '/admin/users');
    expect(mobileNavigation.getByRole('link', { name: 'All Bookings' })).toHaveAttribute('href', '/admin/bookings');

    await user.click(mobileNavigation.getByRole('link', { name: 'Manage Users' }));
    expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).not.toBeInTheDocument();

    setUser('customer');
    rerender(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    mobileNavigation = within(screen.getByRole('navigation', { name: 'Mobile navigation' }));
    expect(mobileNavigation.getByRole('link', { name: 'Events' })).toHaveAttribute('href', '/events');
    expect(mobileNavigation.getByRole('link', { name: 'My bookings' })).toHaveAttribute('href', '/my-bookings');
    expect(mobileNavigation.queryByRole('link', { name: 'Manage Users' })).not.toBeInTheDocument();
  });

  it('closes the mobile menu on logout', async () => {
    const user = userEvent.setup();
    setUser('admin');
    render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    await user.click(within(screen.getByRole('navigation', { name: 'Mobile navigation' })).getByRole('button', { name: 'Logout' }));

    expect(auth.logout).toHaveBeenCalledOnce();
    expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).not.toBeInTheDocument();
  });

  it('provides the unauthenticated Login and Register links in the mobile menu', async () => {
    const user = userEvent.setup();
    auth.isAuthenticated = false;
    auth.user = null;
    render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    const mobileNavigation = within(screen.getByRole('navigation', { name: 'Mobile navigation' }));
    expect(mobileNavigation.getByRole('link', { name: 'Login' })).toHaveAttribute('href', '/login');
    expect(mobileNavigation.getByRole('link', { name: 'Register' })).toHaveAttribute('href', '/register');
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
