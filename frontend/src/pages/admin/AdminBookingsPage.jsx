import { useEffect, useMemo, useState } from 'react';
import EmptyState from '../../components/EmptyState';
import ErrorMessage from '../../components/ErrorMessage';
import LoadingIndicator from '../../components/LoadingIndicator';
import { getAdminBookings } from '../../services/adminService';
import { formatEventDate, formatINR } from '../../utils/format';

function statusClass(status) {
  return status === 'confirmed'
    ? 'bg-emerald-50 text-emerald-700'
    : 'bg-slate-100 text-slate-600';
}

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function loadBookings() {
      setLoading(true);
      setError(null);
      try {
        setBookings(await getAdminBookings());
      } catch (caught) {
        setError(caught);
      } finally {
        setLoading(false);
      }
    }

    loadBookings();
  }, []);

  const totals = useMemo(() => ({
    total: bookings.length,
    confirmed: bookings.filter((booking) => booking.status === 'confirmed').length,
    cancelled: bookings.filter((booking) => booking.status === 'cancelled').length,
  }), [bookings]);

  const filteredBookings = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return bookings.filter((booking) => {
      const matchesStatus = statusFilter === 'all' || booking.status === statusFilter;
      const searchable = [
        booking.customer?.name,
        booking.customer?.email,
        booking.event?.name,
      ].filter(Boolean).join(' ').toLocaleLowerCase();
      return matchesStatus && (!query || searchable.includes(query));
    });
  }, [bookings, search, statusFilter]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-bold text-slate-900">All bookings</h1>

      <section aria-label="Booking totals" className="mt-5 flex flex-wrap gap-3">
        <p className="rounded-xl bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-800">
          Total bookings: {totals.total}
        </p>
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          Confirmed: {totals.confirmed}
        </p>
        <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-700">
          Cancelled: {totals.cancelled}
        </p>
      </section>

      <section className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <label className="block text-sm font-semibold text-slate-700">
          Search bookings
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Customer name, email or event"
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal"
          />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Booking status
          <select
            aria-label="Booking status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
          >
            <option value="all">All</option>
            <option value="confirmed">Confirmed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </label>
      </section>

      {error && <div className="mt-5"><ErrorMessage error={error} /></div>}
      <section className="mt-6">
        {loading ? <LoadingIndicator label="Loading bookings..." /> : error ? null : filteredBookings.length === 0 ? (
          <EmptyState title="No bookings found" message="Try changing the search or status filter." />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="min-w-[1050px] w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3">Booking ID</th>
                  <th scope="col" className="px-4 py-3">Customer</th>
                  <th scope="col" className="px-4 py-3">Event</th>
                  <th scope="col" className="px-4 py-3">Tickets</th>
                  <th scope="col" className="px-4 py-3">Total amount</th>
                  <th scope="col" className="px-4 py-3">Booked</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredBookings.map((booking) => (
                  <tr key={booking.id} className="border-b border-slate-100 last:border-0">
                    <td className="max-w-40 break-all px-4 py-4 font-mono text-xs">{booking.id}</td>
                    <td className="px-4 py-4">
                      <strong>{booking.customer?.name || 'Customer unavailable'}</strong>
                      <span className="block text-slate-500">{booking.customer?.email || ''}</span>
                    </td>
                    <td className="px-4 py-4">
                      <strong>{booking.event?.name || 'Event unavailable'}</strong>
                      <span className="block text-slate-500">{booking.event?.eventCode || ''}</span>
                    </td>
                    <td className="px-4 py-4">{booking.tickets}</td>
                    <td className="whitespace-nowrap px-4 py-4">{formatINR(booking.totalPrice)}</td>
                    <td className="whitespace-nowrap px-4 py-4">{formatEventDate(booking.bookedAt)}</td>
                    <td className="px-4 py-4">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusClass(booking.status)}`}>
                        {booking.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
