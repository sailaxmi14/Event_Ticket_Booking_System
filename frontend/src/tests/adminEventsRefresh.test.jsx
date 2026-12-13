import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminEventsPage from '../pages/admin/AdminEventsPage.jsx';
import { getUpcomingEvents } from '../services/eventService.js';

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

const firstList = [
  {
    id: 'event-1',
    eventCode: 'EVT-1',
    name: 'First Shared Event',
    venue: 'City Hall',
    category: 'Concert',
    dateTime: '2035-06-15T18:30:00.000Z',
    ticketPrice: 125,
    availableSeats: 10,
  },
];

const refreshedList = [
  ...firstList,
  {
    id: 'event-2',
    eventCode: 'EVT-2',
    name: 'Created By Another Admin',
    venue: 'Grand Hall',
    category: 'Theatre',
    dateTime: '2035-07-15T18:30:00.000Z',
    ticketPrice: 90,
    availableSeats: 20,
  },
];

describe('AdminEventsPage shared event refresh', () => {
  it('fetches shared event changes again when an administrator refreshes the list', async () => {
    const user = userEvent.setup();
    getUpcomingEvents
      .mockResolvedValueOnce(firstList)
      .mockResolvedValueOnce(refreshedList);

    render(
      <MemoryRouter>
        <AdminEventsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('First Shared Event')).toBeInTheDocument();
    expect(screen.queryByText('Created By Another Admin')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /refresh events/i }));

    expect(await screen.findByText('Created By Another Admin')).toBeInTheDocument();
    expect(getUpcomingEvents).toHaveBeenCalledTimes(2);
  });
});
