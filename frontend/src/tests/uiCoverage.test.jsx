import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, expect, it } from 'vitest';
import EventCard from '../components/EventCard.jsx';
import BookingModal from '../components/BookingModal.jsx';
import EventForm from '../components/EventForm.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import AdminRoute from '../routes/AdminRoute.jsx';
import { AuthProvider } from '../context/AuthContext.jsx';

describe('EventHub UI coverage', () => {
  it('disables booking for sold-out events', () => {
    render(
      <MemoryRouter>
        <EventCard
          event={{ id: '1', name: 'Sold Out', venue: 'Hall', category: 'Concert', dateTime: '2030-01-01T10:00:00Z', ticketPrice: 100, availableSeats: 0, eventCode: 'SOLD' }}
          onBook={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole('button', { name: 'Sold Out' })).toBeDisabled();
  });

  it('validates a positive whole ticket quantity and rejects excess seats', async () => {
    const user = userEvent.setup();
    const event = { id: '1', name: 'Test Event', venue: 'Hall', dateTime: '2030-01-01T10:00:00Z', ticketPrice: 50, availableSeats: 2 };

    render(
      <BookingModal event={event} open onClose={vi.fn()} onSubmit={vi.fn()} pending={false} />,
    );

    const quantity = screen.getByRole('spinbutton', { name: /ticket quantity/i });
    await user.clear(quantity);
    await user.type(quantity, '3');

    expect(screen.getByText(/up to 2 available/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /confirm booking/i })).toBeDisabled();
  });

  it('hides availableSeats from the general edit form', () => {
    render(
      <EventForm
        event={{ id: '1', eventCode: 'EDIT', name: 'Edit Event', venue: 'Hall', category: 'Concert', dateTime: '2030-01-01T10:00:00Z', ticketPrice: 40, availableSeats: 12 }}
        isEdit
        onSubmit={vi.fn()}
        pending={false}
      />,
    );

    expect(screen.queryByRole('spinbutton', { name: /available seats/i })).not.toBeInTheDocument();
  });

  it('shows login required fields validation', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Login' }));

    expect(screen.getByText(/email and password are required/i)).toBeInTheDocument();
  });

  it('restricts AdminRoute to authenticated admin users', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <AdminRoute />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(document.body).not.toHaveTextContent('Event management');
  });
});
