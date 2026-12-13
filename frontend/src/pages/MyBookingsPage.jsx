import { useEffect, useState } from 'react';
import LoadingIndicator from '../components/LoadingIndicator';
import EmptyState from '../components/EmptyState';
import ErrorMessage from '../components/ErrorMessage';
import ConfirmationDialog from '../components/ConfirmationDialog';
import { formatEventDate, formatINR } from '../utils/format';
import { cancelBooking, getMyBookings } from '../services/bookingService';

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [pending, setPending] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);

    try {
      setBookings(await getMyBookings());
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function confirmCancel() {
    setPending(true);

    try {
      await cancelBooking(selected.id);
      setSelected(null);
      await load();
    } catch (caught) {
      setError(caught);
      setSelected(null);
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-bold text-slate-900">
        My bookings
      </h1>

      {error && (
        <div className="mt-4">
          <ErrorMessage error={error} />
        </div>
      )}

      {loading ? (
        <LoadingIndicator />
      ) : bookings.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No bookings yet"
            message="Browse upcoming events and book your first ticket."
          />
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {bookings.map((booking) => {
            const eligible =
              booking.status === 'confirmed' &&
              new Date(booking.event?.dateTime).getTime() > Date.now();

            return (
              <article
                key={booking.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-slate-900">
                        {booking.event?.name}
                      </h2>

                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                          booking.status === 'confirmed'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {booking.status}
                      </span>
                    </div>

                    <p className="mt-1 text-sm text-slate-500">
                      {booking.event?.venue} · {booking.event?.eventCode}
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                      {formatEventDate(booking.event?.dateTime)}
                    </p>
                  </div>

                  {eligible && (
                    <button
                      onClick={() => setSelected(booking)}
                      className="h-fit rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600"
                    >
                      Cancel booking
                    </button>
                  )}
                </div>

                <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-slate-400">Tickets</dt>
                    <dd className="mt-1 font-semibold">
                      {booking.tickets}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-slate-400">Unit price</dt>
                    <dd className="mt-1 font-semibold">
                      {formatINR(booking.unitPrice)}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-slate-400">Total</dt>
                    <dd className="mt-1 font-semibold">
                      {formatINR(booking.totalPrice)}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-slate-400">Booked</dt>
                    <dd className="mt-1 font-semibold">
                      {formatEventDate(booking.bookedAt)}
                    </dd>
                  </div>
                </dl>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(selected)}
        title="Cancel booking?"
        message="This cancels the complete booking and restores all tickets."
        confirmLabel="Cancel booking"
        cancelLabel="Keep Booking"
        pending={pending}
        onConfirm={confirmCancel}
        onClose={() => setSelected(null)}
      />
    </main>
  );
}