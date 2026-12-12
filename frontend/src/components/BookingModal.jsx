import { useState } from 'react';
import { formatEventDate, formatINR } from '../utils/format';

export default function BookingModal({ event, open, onClose, onSubmit, pending, error }) {
  const [tickets, setTickets] = useState(1);
  if (!open || !event) return null;
  const quantity = Number(tickets);
  const valid = Number.isInteger(quantity) && quantity > 0 && quantity <= event.availableSeats;

  async function submit() {
    if (!valid) return;
    await onSubmit(quantity);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" role="dialog" aria-modal="true" aria-label="Book tickets">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-xl font-bold text-slate-900">Book tickets</h2>
        <p className="mt-1 font-semibold text-indigo-700">{event.name}</p>
        <p className="mt-1 text-sm text-slate-500">{event.venue} · {formatEventDate(event.dateTime)}</p>
        {error && <p className="mt-4 text-sm text-red-600" role="alert">{error}</p>}
        <label className="mt-5 block text-sm font-semibold text-slate-700">
          Ticket quantity
          <input
            type="number"
            min="1"
            max={event.availableSeats}
            value={tickets}
            onChange={(change) => setTickets(change.target.value)}
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
        {!valid && <p className="mt-2 text-sm text-red-600">Enter 1 or more tickets, up to {event.availableSeats} available.</p>}
        <div className="mt-4 flex items-center justify-between rounded-xl bg-indigo-50 px-4 py-3">
          <span className="text-sm text-slate-600">Estimated total</span>
          <strong>{formatINR(valid ? quantity * Number(event.ticketPrice) : 0)}</strong>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">Cancel</button>
          <button type="button" disabled={!valid || pending} onClick={submit} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {pending ? 'Booking...' : 'Confirm booking'}
          </button>
        </div>
      </div>
    </div>
  );
}
