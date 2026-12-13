import { useEffect, useState } from 'react';
import EventForm from '../../components/EventForm';
import LoadingIndicator from '../../components/LoadingIndicator';
import EmptyState from '../../components/EmptyState';
import ErrorMessage from '../../components/ErrorMessage';
import ConfirmationDialog from '../../components/ConfirmationDialog';
import { formatEventDate, formatINR } from '../../utils/format';
import { addSeats, createEvent, deleteEvent, getUpcomingEvents, updateEvent } from '../../services/eventService';

export default function AdminEventsPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');
  const [pending, setPending] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [seatEvent, setSeatEvent] = useState(null);
  const [seatCount, setSeatCount] = useState(10);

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

  async function save(payload) {
    setPending(true);
    setError(null);
    try {
      if (editing) await updateEvent(editing.id, payload);
      else await createEvent(payload);
      setEditing(null);
      setSuccess(editing ? 'Event updated.' : 'Event created.');
      await load();
    } catch (caught) {
      setError(caught);
    } finally {
      setPending(false);
    }
  }

  async function confirmDelete() {
    setPending(true);
    try {
      await deleteEvent(deleting.id);
      setDeleting(null);
      setSuccess('Event deleted.');
      await load();
    } catch (caught) {
      setError(caught);
      setDeleting(null);
    } finally {
      setPending(false);
    }
  }

  async function confirmSeats() {
    const seats = Number(seatCount);
    if (!Number.isInteger(seats) || seats <= 0) {
      setError({ message: 'Seats must be a positive whole number.' });
      return;
    }
    setPending(true);
    try {
      await addSeats(seatEvent.id, seats);
      setSeatEvent(null);
      setSuccess('Seats added.');
      await load();
    } catch (caught) {
      setError(caught);
      setSeatEvent(null);
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-bold text-slate-900">Event management</h1>
      {success && <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">{success}</p>}
      {error && <div className="mt-4"><ErrorMessage error={error} /></div>}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">{editing ? 'Edit event' : 'Create event'}</h2>
          {editing && <button onClick={() => setEditing(null)} className="text-sm font-semibold text-indigo-600">Cancel edit</button>}
        </div>
        <EventForm event={editing} isEdit={Boolean(editing)} onSubmit={save} pending={pending} submitLabel={editing ? 'Update event' : 'Create event'} />
      </section>
      <section className="mt-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-slate-900">Upcoming events</h2>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="rounded-lg border border-indigo-200 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? 'Refreshing...' : 'Refresh events'}
          </button>
        </div>
        {loading ? <LoadingIndicator /> : events.length === 0 ? <EmptyState title="No upcoming events" /> :
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr><th className="px-4 py-3">Event</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Price</th><th className="px-4 py-3">Seats</th><th className="px-4 py-3 text-right">Actions</th></tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-4"><strong>{event.name}</strong><br /><span className="text-slate-400">{event.eventCode}</span></td>
                    <td className="px-4 py-4">{formatEventDate(event.dateTime)}</td>
                    <td className="px-4 py-4">{formatINR(event.ticketPrice)}</td>
                    <td className="px-4 py-4">{event.availableSeats}</td>
                    <td className="px-4 py-4 text-right">
                      <button onClick={() => setEditing(event)} className="mr-2 rounded-lg border border-slate-300 px-3 py-1.5">Edit</button>
                      <button onClick={() => setSeatEvent(event)} className="mr-2 rounded-lg border border-indigo-200 px-3 py-1.5 text-indigo-700">Add seats</button>
                      <button onClick={() => setDeleting(event)} className="rounded-lg border border-red-200 px-3 py-1.5 text-red-600">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>}
      </section>
      <ConfirmationDialog open={Boolean(deleting)} title="Delete event?" message="Deletion is blocked when booking history exists." confirmLabel="Delete" pending={pending} onConfirm={confirmDelete} onClose={() => setDeleting(null)} />
      {seatEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6">
            <h2 className="text-lg font-bold">Add seats</h2>
            <p className="mt-1 text-sm text-slate-500">{seatEvent.name}</p>
            <label className="mt-4 block text-sm font-semibold">Seats
              <input type="number" min="1" step="1" value={seatCount} onChange={(e) => setSeatCount(e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <div className="mt-5 flex justify-end gap-3">
              <button onClick={() => setSeatEvent(null)} className="rounded-lg border border-slate-300 px-4 py-2">Cancel</button>
              <button disabled={pending} onClick={confirmSeats} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Add seats</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
