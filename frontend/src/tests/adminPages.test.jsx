import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AdminBookingsPage from '../pages/admin/AdminBookingsPage.jsx';
import AdminUsersPage from '../pages/admin/AdminUsersPage.jsx';
import api from '../services/api.js';

vi.mock('../services/api.js', () => ({
  default: { get: vi.fn() },
}));

afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());

const users = [
  {
    id: 'customer-1',
    name: 'Avery Customer',
    email: 'avery@example.com',
    role: 'customer',
    createdAt: '2026-01-03T10:00:00.000Z',
    totalBookings: 3,
    confirmedBookings: 2,
    cancelledBookings: 1,
  },
  {
    id: 'customer-2',
    name: 'Riley NoBookings',
    email: 'riley@example.com',
    role: 'customer',
    createdAt: '2026-02-04T10:00:00.000Z',
    totalBookings: 0,
    confirmedBookings: 0,
    cancelledBookings: 0,
  },
];

const bookings = [
  {
    id: 'booking-1',
    customer: { id: 'customer-1', name: 'Avery Customer', email: 'avery@example.com' },
    event: { id: 'event-1', eventCode: 'EVT-101', name: 'Winter Concert', venue: 'City Hall', dateTime: '2027-01-10T18:00:00.000Z' },
    tickets: 2,
    unitPrice: 75.5,
    totalPrice: 151,
    bookedAt: '2026-10-10T12:00:00.000Z',
    status: 'confirmed',
  },
  {
    id: 'booking-2',
    customer: { id: 'customer-2', name: 'Riley NoBookings', email: 'riley@example.com' },
    event: { id: 'event-2', eventCode: 'EVT-202', name: 'Spring Theatre', venue: 'Grand Stage', dateTime: '2027-03-10T18:00:00.000Z' },
    tickets: 1,
    unitPrice: 40,
    totalPrice: 40,
    bookedAt: '2026-11-10T12:00:00.000Z',
    status: 'cancelled',
  },
];

describe('AdminUsersPage', () => {
  it('renders customer data and filters by name or email', async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValueOnce({ data: { users } });

    render(<AdminUsersPage />);

    expect(await screen.findByText('Avery Customer')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('Riley NoBookings')).toBeInTheDocument();

    await user.type(screen.getByRole('searchbox', { name: /search customers/i }), 'riley@');

    expect(screen.getByText('Riley NoBookings')).toBeInTheDocument();
    expect(screen.queryByText('Avery Customer')).not.toBeInTheDocument();
  });

  it('loads the selected customer booking history when View Bookings is activated', async () => {
    const user = userEvent.setup();
    api.get
      .mockResolvedValueOnce({ data: { users } })
      .mockResolvedValueOnce({ data: { bookings: [bookings[0]] } });

    render(<AdminUsersPage />);

    const row = (await screen.findByText('Avery Customer')).closest('tr');
    await user.click(within(row).getByRole('button', { name: 'View Bookings' }));

    expect(await screen.findByRole('dialog', { name: /avery customer bookings/i })).toBeInTheDocument();
    expect(screen.getByText('Winter Concert')).toBeInTheDocument();
    expect(api.get).toHaveBeenLastCalledWith('/admin/users/customer-1/bookings');
  });

  it('shows loading, empty and error states', async () => {
    let resolveRequest;
    api.get.mockImplementationOnce(() => new Promise((resolve) => { resolveRequest = resolve; }));

    const { rerender } = render(<AdminUsersPage />);
    expect(screen.getByRole('status')).toBeInTheDocument();

    resolveRequest({ data: { users: [] } });
    expect(await screen.findByText(/no customers found/i)).toBeInTheDocument();

    api.get.mockRejectedValueOnce(new Error('Customer list unavailable'));
    rerender(<AdminUsersPage key="error" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Customer list unavailable');
    expect(screen.queryByText(/no customers found/i)).not.toBeInTheDocument();
  });
});

describe('AdminBookingsPage', () => {
  it('renders booking records and actual status totals, then filters by status and search text', async () => {
    const user = userEvent.setup();
    api.get.mockResolvedValueOnce({ data: { bookings } });

    render(<AdminBookingsPage />);

    expect(await screen.findByText('Winter Concert')).toBeInTheDocument();
    expect(screen.getByText('Avery Customer')).toBeInTheDocument();
    expect(screen.getByText('EVT-101')).toBeInTheDocument();
    expect(screen.getByText(/151/)).toBeInTheDocument();
    expect(screen.getByText(/total bookings:\s*2/i)).toBeInTheDocument();
    expect(screen.getByText(/confirmed:\s*1/i)).toBeInTheDocument();
    expect(screen.getByText(/cancelled:\s*1/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel|delete|edit/i })).not.toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: /booking status/i }), 'cancelled');
    expect(screen.getByText('Spring Theatre')).toBeInTheDocument();
    expect(screen.queryByText('Winter Concert')).not.toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: /booking status/i }), 'all');
    await user.type(screen.getByRole('searchbox', { name: /search bookings/i }), 'Avery');
    expect(screen.getByText('Winter Concert')).toBeInTheDocument();
    expect(screen.queryByText('Spring Theatre')).not.toBeInTheDocument();
  });

  it('shows loading, empty and error states', async () => {
    let resolveRequest;
    api.get.mockImplementationOnce(() => new Promise((resolve) => { resolveRequest = resolve; }));

    const { rerender } = render(<AdminBookingsPage />);
    expect(screen.getByRole('status')).toBeInTheDocument();

    resolveRequest({ data: { bookings: [] } });
    expect(await screen.findByText(/no bookings found/i)).toBeInTheDocument();

    api.get.mockRejectedValueOnce(new Error('Booking list unavailable'));
    rerender(<AdminBookingsPage key="error" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Booking list unavailable');
    expect(screen.queryByText(/no bookings found/i)).not.toBeInTheDocument();
  });
});
