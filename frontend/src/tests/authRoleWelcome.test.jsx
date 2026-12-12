import { useEffect, useState } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '../context/AuthContext.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';
import EventsPage from '../pages/EventsPage.jsx';
import AdminDashboardPage from '../pages/admin/AdminDashboardPage.jsx';
import AdminEventsPage from '../pages/admin/AdminEventsPage.jsx';
import WelcomeBanner from '../components/WelcomeBanner.jsx';
import ProtectedRoute from '../routes/ProtectedRoute.jsx';
import AdminRoute from '../routes/AdminRoute.jsx';
import CustomerRoute from '../routes/CustomerRoute.jsx';
import { getUpcomingEvents } from '../services/eventService.js';
import { login } from '../services/authService.js';

vi.mock('../services/authService.js', () => ({
  login: vi.fn(),
  register: vi.fn(),
}));

vi.mock('../services/eventService.js', () => ({
  getUpcomingEvents: vi.fn(),
  searchEvents: vi.fn(),
  bookEvent: vi.fn(),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  deleteEvent: vi.fn(),
  addSeats: vi.fn(),
}));

afterEach(cleanup);

const customer = { id: 'customer-1', name: 'Avery Customer', email: 'avery@example.com', role: 'customer' };
const admin = { id: 'admin-1', name: 'Morgan Admin', email: 'morgan@example.com', role: 'admin' };
const sampleEvent = {
  id: 'event-1',
  eventCode: 'EVT-1',
  name: 'Evening Concert',
  venue: 'City Hall',
  category: 'Concert',
  dateTime: '2035-06-15T18:30:00.000Z',
  ticketPrice: 125,
  availableSeats: 10,
};

function SessionSetup({ user, children }) {
  const { loginAuth } = useAuth();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loginAuth({ token: 'test-token', user });
    setReady(true);
  }, []);
  return ready ? children : null;
}

function renderWithSession(ui, user, initialEntries = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <SessionSetup user={user}>{ui}</SessionSetup>
      </AuthProvider>
    </MemoryRouter>,
  );
}

function RoleRouteHarness({ user, initialPath, children }) {
  return (
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <SessionSetup user={user}>
          <Routes>
            <Route path="/login" element={<p>Login route</p>} />
            <Route path="/events" element={<p>Customer events route</p>} />
            <Route element={<ProtectedRoute />}>
              <Route element={<CustomerRoute />}>
                <Route path="/my-bookings" element={children.myBookings} />
              </Route>
              <Route element={<AdminRoute />}>
                <Route path="/admin/events" element={children.adminEvents} />
              </Route>
            </Route>
          </Routes>
        </SessionSetup>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('password visibility', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('starts login password masked and toggles visibility without changing its value or submitting', async () => {
    const user = userEvent.setup();
    login.mockResolvedValue({ token: 'token', user: customer });
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    const password = screen.getByLabelText('Password');
    await user.type(password, 'PrivatePass123');

    expect(password).toHaveAttribute('type', 'password');
    expect(password).toHaveValue('PrivatePass123');

    const showPassword = screen.getByRole('button', { name: 'Show Password' });
    showPassword.focus();
    await user.keyboard('{Enter}');
    expect(password).toHaveAttribute('type', 'text');
    expect(password).toHaveValue('PrivatePass123');
    expect(login).not.toHaveBeenCalled();

    const hidePassword = screen.getByRole('button', { name: 'Hide Password' });
    hidePassword.focus();
    await user.keyboard(' ');
    expect(password).toHaveAttribute('type', 'password');
    expect(password).toHaveValue('PrivatePass123');
    expect(login).not.toHaveBeenCalled();
  });

  it('toggles registration password fields independently', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthProvider>
          <RegisterPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    const password = screen.getByLabelText('Password');
    const confirmation = screen.getByLabelText('Confirm password');
    await user.type(password, 'Registration123');
    await user.type(confirmation, 'Registration123');

    expect(password).toHaveAttribute('type', 'password');
    expect(confirmation).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Show Password' }));
    expect(password).toHaveAttribute('type', 'text');
    expect(confirmation).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Show Confirm password' }));
    expect(password).toHaveAttribute('type', 'text');
    expect(confirmation).toHaveAttribute('type', 'text');
    expect(password).toHaveValue('Registration123');
    expect(confirmation).toHaveValue('Registration123');

    await user.click(screen.getByRole('button', { name: 'Hide Password' }));
    expect(password).toHaveAttribute('type', 'password');
    expect(confirmation).toHaveAttribute('type', 'text');
  });
});

describe('role-based interfaces', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUpcomingEvents.mockResolvedValue([sampleEvent]);
  });

  it('shows booking controls to customers', async () => {
    renderWithSession(<EventsPage />, customer);

    expect(await screen.findByRole('button', { name: 'Book Tickets' })).toBeInTheDocument();
  });

  it('does not show booking controls or booking dialog to admins', async () => {
    renderWithSession(<EventsPage />, admin);

    await screen.findByText('Evening Concert');
    expect(screen.queryByRole('button', { name: 'Book Tickets' })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Book tickets' })).not.toBeInTheDocument();
  });

  it('allows customers to access My Bookings', async () => {
    render(
      <RoleRouteHarness
        user={customer}
        initialPath="/my-bookings"
        children={{ myBookings: <p>Customer booking history</p>, adminEvents: <p>Admin events</p> }}
      />,
    );

    expect(await screen.findByText('Customer booking history')).toBeInTheDocument();
  });

  it('redirects customers away from administrative routes', async () => {
    render(
      <RoleRouteHarness
        user={customer}
        initialPath="/admin/events"
        children={{ myBookings: <p>Customer booking history</p>, adminEvents: <AdminEventsPage /> }}
      />,
    );

    expect(await screen.findByText('Customer events route')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Event management' })).not.toBeInTheDocument();
  });

  it('keeps admin event management available to admins', async () => {
    render(
      <RoleRouteHarness
        user={admin}
        initialPath="/admin/events"
        children={{ myBookings: <p>Customer booking history</p>, adminEvents: <AdminEventsPage /> }}
      />,
    );

    expect(await screen.findByRole('heading', { name: 'Event management' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create event' })).toBeInTheDocument();
  });

  it.each([
    [customer, 'Customer event dashboard'],
    [admin, 'Administrator dashboard route'],
  ])('continues redirecting %s users to their role dashboard after login', async (user, destination) => {
    const client = userEvent.setup();
    login.mockResolvedValue({ token: 'token', user });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/events" element={<p>Customer event dashboard</p>} />
            <Route path="/admin" element={<p>Administrator dashboard route</p>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    await client.type(screen.getByLabelText('Email'), user.email);
    await client.type(screen.getByLabelText('Password'), 'Password123');
    await client.click(screen.getByRole('button', { name: 'Login' }));

    expect(await screen.findByText(destination)).toBeInTheDocument();
  });
});

describe('personalized dashboard welcome', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUpcomingEvents.mockResolvedValue([]);
  });

  it('greets the authenticated customer by first name with the customer description', async () => {
    renderWithSession(<EventsPage />, customer);

    expect(await screen.findByText('Hey Avery, welcome to EventHub! 👋')).toBeInTheDocument();
    expect(screen.getByText('Discover exciting events and book your tickets.')).toBeInTheDocument();
  });

  it('greets the authenticated admin by first name with the admin description', async () => {
    renderWithSession(<AdminDashboardPage />, admin);

    expect(await screen.findByText('Hey Morgan, welcome to EventHub! 👋')).toBeInTheDocument();
    expect(screen.getByText('Manage your events, update event details and monitor seat availability.')).toBeInTheDocument();
  });

  it('uses the fallback when the authenticated name is unavailable', async () => {
    renderWithSession(<AdminDashboardPage />, { ...admin, name: '   ' });

    expect(await screen.findByText('Welcome to EventHub!')).toBeInTheDocument();
  });

  it('does not show a welcome greeting on the unauthenticated login page', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <WelcomeBanner description="Private welcome" />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByText(/welcome to EventHub/i)).not.toBeInTheDocument();
  });

  it('does not retain the previous user name after logout and account switching', async () => {
    const user = userEvent.setup();
    function AccountSwitcher() {
      const { loginAuth, logout } = useAuth();
      return (
        <div>
          <button onClick={() => loginAuth({ token: 'first', user: customer })}>Sign in customer</button>
          <button onClick={logout}>Sign out</button>
          <button onClick={() => loginAuth({ token: 'second', user: admin })}>Switch account</button>
          <WelcomeBanner description="Current account" />
        </div>
      );
    }

    render(
      <AuthProvider>
        <AccountSwitcher />
      </AuthProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Sign in customer' }));
    expect(screen.getByText('Hey Avery, welcome to EventHub! 👋')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Switch account' }));
    expect(screen.getByText('Hey Morgan, welcome to EventHub! 👋')).toBeInTheDocument();
    expect(screen.queryByText('Hey Avery, welcome to EventHub! 👋')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(screen.queryByText('Hey Morgan, welcome to EventHub! 👋')).not.toBeInTheDocument();
  });
});
