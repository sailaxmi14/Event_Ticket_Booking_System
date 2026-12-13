import { MemoryRouter } from 'react-router-dom';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, vi, describe, expect, it } from 'vitest';
import EventCard from '../components/EventCard.jsx';
import BookingModal from '../components/BookingModal.jsx';
import EventForm from '../components/EventForm.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import AdminRoute from '../routes/AdminRoute.jsx';
import { AuthProvider } from '../context/AuthContext.jsx';

afterEach(cleanup);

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

  it('omits an unchanged edit date so stored sub-minute precision is preserved', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const event = {
      id: '2',
      eventCode: 'EDIT-PRECISION',
      name: 'Original Event',
      venue: 'Hall',
      category: 'Concert',
      dateTime: '2035-06-15T18:30:45.123Z',
      ticketPrice: 40,
      availableSeats: 12,
    };

    render(
      <EventForm
        event={event}
        isEdit
        onSubmit={onSubmit}
        pending={false}
        submitLabel="Update event"
      />,
    );

    await user.clear(screen.getByRole('textbox', { name: /event name/i }));
    await user.type(screen.getByRole('textbox', { name: /event name/i }), 'Updated Event');
    await user.click(screen.getByRole('button', { name: /update event/i }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Updated Event',
      eventCode: 'EDIT-PRECISION',
    }));
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('dateTime');
  });

  it('includes a changed edit date as a UTC ISO timestamp', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const event = {
      id: '3',
      eventCode: 'EDIT-DATE',
      name: 'Original Event',
      venue: 'Hall',
      category: 'Concert',
      dateTime: '2035-06-15T18:30:00.000Z',
      ticketPrice: 40,
      availableSeats: 12,
    };
    const changedLocalDateTime = '2035-06-16T19:45';

    render(
      <EventForm
        event={event}
        isEdit
        onSubmit={onSubmit}
        pending={false}
        submitLabel="Update event"
      />,
    );

    fireEvent.change(screen.getByLabelText(/date and time/i), {
      target: { value: changedLocalDateTime },
    });
    await user.click(screen.getByRole('button', { name: /update event/i }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      dateTime: new Date(changedLocalDateTime).toISOString(),
    }));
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
