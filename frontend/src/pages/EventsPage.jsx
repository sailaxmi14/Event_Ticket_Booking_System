import { useEffect, useState } from 'react';
import EventCard from '../components/EventCard';
import EventFilters from '../components/EventFilters';
import BookingModal from '../components/BookingModal';
import LoadingIndicator from '../components/LoadingIndicator';
import EmptyState from '../components/EmptyState';
import ErrorMessage from '../components/ErrorMessage';
import WelcomeBanner from '../components/WelcomeBanner';
import { useAuth } from '../context/AuthContext';
import { getUpcomingEvents, searchEvents, bookEvent } from '../services/eventService';

const emptyFilters = {
  name: '', venue: '', category: '', startDate: '', endDate: '', minPrice: '', maxPrice: '',
};

export default function EventsPage() {
  const { user } = useAuth();
  const canBook = user?.role === 'customer';
  const [events, setEvents] = useState([]);
  const [filters, setFilters] = useState(emptyFilters);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [bookingPending, setBookingPending] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [success, setSuccess] = useState('');

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setEvents(await getUpcomingEvents());
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function search() {
    setLoading(true);
    setError(null);
    try {
      const params = Object.fromEntries(
        Object.entries(filters).filter(([, value]) => value !== ''),
      );
      if (params.startDate) params.startDate = new Date(params.startDate).toISOString();
      if (params.endDate) params.endDate = new Date(params.endDate).toISOString();
      setEvents(await searchEvents(params));
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
  }

  async function reset() {
    setFilters(emptyFilters);
    await load();
  }

  async function submitBooking(tickets) {
    setBookingPending(true);
    setBookingError('');
    try {
      await bookEvent(selectedEvent.id, tickets);
      setSuccess('Booking confirmed.');
      setSelectedEvent(null);
      await load();
    } catch (caught) {
      setBookingError(caught?.response?.data?.error?.message || 'Booking could not be completed.');
    } finally {
      setBookingPending(false);
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {canBook && <WelcomeBanner description="Discover exciting events and book your tickets." />}
      <div className="flex items-end justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-widest text-indigo-600">Discover</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">Upcoming events</h1>
        </div>
      </div>
      <div className="mt-6"><EventFilters filters={filters} onChange={setFilters} onSearch={search} onReset={reset} /></div>
      {success && <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700" role="status">{success}</p>}
      {error && <div className="mt-4"><ErrorMessage error={error} /></div>}
      {loading ? <LoadingIndicator /> : events.length === 0 ? <div className="mt-6"><EmptyState title="No upcoming events" message="Try changing or resetting your filters." /></div> :
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              canBook={canBook}
              onBook={canBook ? setSelectedEvent : undefined}
            />
          ))}
        </div>}
      {canBook && (
        <BookingModal
          event={selectedEvent}
          open={Boolean(selectedEvent)}
          onClose={() => setSelectedEvent(null)}
          onSubmit={submitBooking}
          pending={bookingPending}
          error={bookingError}
        />
      )}
    </main>
  );
}
