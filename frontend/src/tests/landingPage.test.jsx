import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';

const { auth } = vi.hoisted(() => ({
  auth: {
    isAuthenticated: false,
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

afterEach(() => {
  cleanup();
  window.history.replaceState({}, '', '/');
  auth.isAuthenticated = false;
  auth.user = null;
  vi.clearAllMocks();
});

function renderAt(path = '/', role = null) {
  window.history.replaceState({}, '', path);
  auth.isAuthenticated = Boolean(role);
  auth.user = role
    ? {
      id: `${role}-1`,
      name: role === 'admin' ? 'Morgan Admin' : 'Avery Customer',
      email: `${role}@example.com`,
      role,
    }
    : null;

  return render(<App />);
}

describe('public landing page', () => {
  it('renders the hero and four informational event categories at the public root', async () => {
    renderAt('/');

    const heroHeading = await screen.findByRole('heading', { level: 1 });
    expect(heroHeading).toHaveTextContent(/Discover events\.\s*Book your next experience\./);
    expect(screen.getByText(/Explore concerts/)).toHaveTextContent(
      /Explore concerts, conferences, sports and more\.\s*Find your next event and book tickets with ease\./,
    );
    expect(screen.getByRole('heading', { name: 'Find your next experience' })).toBeInTheDocument();
    expect(screen.getByText('Sign in to explore upcoming events and book your tickets.')).toBeInTheDocument();

    for (const category of ['Concerts', 'Conferences', 'Sports', 'Theatre']) {
      expect(screen.getByText(category)).toBeInTheDocument();
    }

    const heroImage = screen.getByRole('img', { name: /concert crowd/i });
    expect(heroImage.getAttribute('src')).toMatch(/^\/images\//);
  });

  it('shows only EventHub, Login and Register in the public navbar', async () => {
    renderAt('/');

    const header = within(screen.getByRole('banner'));
    expect(header.getByRole('link', { name: 'EventHub' })).toHaveAttribute('href', '/');
    expect(header.getByRole('link', { name: 'Login' })).toHaveAttribute('href', '/login');
    expect(header.getByRole('link', { name: 'Register' })).toHaveAttribute('href', '/register');
    expect(header.queryByRole('link', { name: 'Browse Events' })).not.toBeInTheDocument();
    expect(header.getAllByRole('link')).toHaveLength(3);
  });

  it('keeps Browse Events in the hero and navigates it to login', async () => {
    const user = userEvent.setup();
    renderAt('/');

    const browseLink = await screen.findByRole('link', { name: 'Browse Events' });
    expect(within(screen.getByRole('banner')).queryByRole('link', { name: 'Browse Events' }))
      .not.toBeInTheDocument();
    await user.click(browseLink);

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('navigates Create an account to registration', async () => {
    const user = userEvent.setup();
    renderAt('/');

    await screen.findByRole('link', { name: 'Browse Events' });
    await user.click(await screen.findByRole('link', { name: 'Create an account' }));

    expect(await screen.findByRole('heading', { name: 'Create account' })).toBeInTheDocument();
  });

  it('redirects an authenticated customer from the public root to the events dashboard', async () => {
    renderAt('/', 'customer');

    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument();
  });

  it('redirects an authenticated administrator from the public root to the admin dashboard', async () => {
    renderAt('/', 'admin');

    expect(await screen.findByRole('heading', { name: 'Admin dashboard' })).toBeInTheDocument();
  });
});

describe('existing protected routes', () => {
  it.each([
    '/events',
    '/my-bookings',
    '/admin',
    '/admin/events',
    '/admin/users',
    '/admin/bookings',
  ])('continues to require authentication for %s', async (path) => {
    renderAt(path);

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });
});
