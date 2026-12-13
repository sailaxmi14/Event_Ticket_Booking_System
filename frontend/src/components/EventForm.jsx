import { useEffect, useState } from 'react';
import { toLocalDateTimeInput } from '../utils/format';

const emptyEvent = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'Concert',
  dateTime: '',
  ticketPrice: '',
  availableSeats: '',
};

export default function EventForm({ event, onSubmit, pending, submitLabel = 'Save event', isEdit = false }) {
  const [form, setForm] = useState(emptyEvent);
  const [error, setError] = useState('');

  useEffect(() => {
    if (event) {
      setForm({
        eventCode: event.eventCode || '',
        name: event.name || '',
        venue: event.venue || '',
        category: event.category || 'Concert',
        dateTime: toLocalDateTimeInput(event.dateTime),
        ticketPrice: event.ticketPrice ?? '',
        availableSeats: event.availableSeats ?? '',
      });
    } else {
      setForm(emptyEvent);
    }
  }, [event]);

  function change(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(e) {
    e.preventDefault();
    if (!form.eventCode.trim() || !form.name.trim() || !form.venue.trim() || !form.dateTime) {
      setError('Event code, name, venue and date/time are required.');
      return;
    }
    const ticketPrice = Number(form.ticketPrice);
    const availableSeats = Number(form.availableSeats);
    if (!Number.isFinite(ticketPrice) || ticketPrice < 0) {
      setError('Ticket price must be nonnegative.');
      return;
    }
    if (!isEdit && (!Number.isInteger(availableSeats) || availableSeats < 0)) {
      setError('Available seats must be a nonnegative whole number.');
      return;
    }
    setError('');
    const payload = {
      eventCode: form.eventCode,
      name: form.name,
      venue: form.venue,
      category: form.category,
      ticketPrice,
    };
    if (!isEdit || form.dateTime !== toLocalDateTimeInput(event.dateTime)) {
      payload.dateTime = new Date(form.dateTime).toISOString();
    }
    if (!isEdit) {
      payload.availableSeats = availableSeats;
    }
    await onSubmit(payload);
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      {error && <p className="sm:col-span-2 text-sm text-red-600" role="alert">{error}</p>}
      {[
        ['eventCode', 'Event code', 'text'],
        ['name', 'Event name', 'text'],
        ['venue', 'Venue', 'text'],
        ['ticketPrice', 'Ticket price (INR)', 'number'],
        ['availableSeats', 'Available seats', 'number'],
        ['dateTime', 'Date and time', 'datetime-local'],
      ].filter(([field]) => !(isEdit && field === 'availableSeats')).map(([field, label, type]) => (
        <label key={field} className="text-sm font-semibold text-slate-700">
          {label}
          <input
            type={type}
            step={type === 'number' ? '0.01' : undefined}
            value={form[field]}
            onChange={(e) => change(field, e.target.value)}
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
      ))}
      <label className="text-sm font-semibold text-slate-700">
        Category
        <select value={form.category} onChange={(e) => change('category', e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2">
          {['Concert', 'Conference', 'Sports', 'Theatre', 'Other'].map((category) => <option key={category}>{category}</option>)}
        </select>
      </label>
      <div className="sm:col-span-2 flex justify-end">
        <button disabled={pending} className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
          {pending ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
