import { formatEventDate, formatINR } from '../utils/format';

const categoryStyles = {
  Concert: 'bg-violet-100 text-violet-700',
  Conference: 'bg-blue-100 text-blue-700',
  Sports: 'bg-emerald-100 text-emerald-700',
  Theatre: 'bg-amber-100 text-amber-700',
  Other: 'bg-slate-100 text-slate-700',
};

export default function EventCard({ event, onBook, canBook = true }) {
  const started = new Date(event.dateTime).getTime() <= Date.now();
  const soldOut = event.availableSeats === 0;
  const disabled = started || soldOut;

  return (
    <article className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 p-5">
        <div className="flex items-start justify-between gap-3">
          <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${categoryStyles[event.category] || categoryStyles.Other}`}>
            {event.category}
          </span>
          <span className="text-xs font-semibold text-slate-400">{event.eventCode}</span>
        </div>
        <h2 className="mt-4 text-lg font-bold text-slate-900">{event.name}</h2>
        <p className="mt-1 text-sm text-slate-500">{event.venue}</p>
      </div>
      <div className="p-5">
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-slate-400">Date & time</dt>
            <dd className="mt-1 font-semibold text-slate-700">{formatEventDate(event.dateTime)}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Ticket</dt>
            <dd className="mt-1 font-semibold text-slate-700">{formatINR(event.ticketPrice)}</dd>
          </div>
        </dl>
        <div className="mt-5 flex items-center justify-between">
          <span className={`text-sm font-semibold ${soldOut ? 'text-red-600' : 'text-slate-600'}`}>
            {soldOut ? 'Sold Out' : `${event.availableSeats} seats available`}
          </span>
          {canBook && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onBook(event)}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {started ? 'Started' : soldOut ? 'Sold Out' : 'Book Tickets'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
