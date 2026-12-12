import { useEffect, useMemo, useState } from 'react';
import EmptyState from '../../components/EmptyState';
import ErrorMessage from '../../components/ErrorMessage';
import LoadingIndicator from '../../components/LoadingIndicator';
import { getAdminUserBookings, getAdminUsers } from '../../services/adminService';
import { formatEventDate, formatINR } from '../../utils/format';

function bookingStatusClass(status) {
  return status === 'confirmed'
    ? 'bg-emerald-50 text-emerald-700'
    : 'bg-slate-100 text-slate-600';
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [userBookings, setUserBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState(null);

  useEffect(() => {
    async function loadUsers() {
      setLoading(true);
      setError(null);
      try {
        setUsers(await getAdminUsers());
      } catch (caught) {
        setError(caught);
      } finally {
        setLoading(false);
      }
    }

    loadUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return users;
    return users.filter((user) =>
      user.name.toLocaleLowerCase().includes(query) ||
      user.email.toLocaleLowerCase().includes(query),
    );
  }, [search, users]);

  async function viewBookings(user) {
    setSelectedUser(user);
    setUserBookings([]);
    setBookingsError(null);
    setBookingsLoading(true);
    try {
      setUserBookings(await getAdminUserBookings(user.id));
    } catch (caught) {
      setBookingsError(caught);
    } finally {
      setBookingsLoading(false);
    }
  }

  function closeBookings() {
    setSelectedUser(null);
    setUserBookings([]);
    setBookingsError(null);
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-bold text-slate-900">Manage users</h1>
      <label className="mt-5 block max-w-lg text-sm font-semibold text-slate-700">
        Search customers
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by name or email"
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal"
        />
      </label>

      {error && <div className="mt-5"><ErrorMessage error={error} /></div>}
      <section className="mt-6">
        {loading ? <LoadingIndicator label="Loading customers..." /> : error ? null : filteredUsers.length === 0 ? (
          <EmptyState title="No customers found" message="Try a different name or email search." />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="min-w-[850px] w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3">Customer</th>
                  <th scope="col" className="px-4 py-3">Registered</th>
                  <th scope="col" className="px-4 py-3">Total bookings</th>
                  <th scope="col" className="px-4 py-3">Confirmed</th>
                  <th scope="col" className="px-4 py-3">Cancelled</th>
                  <th scope="col" className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-4">
                      <strong>{user.name}</strong>
                      <span className="block text-slate-500">{user.email}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4">{formatEventDate(user.createdAt)}</td>
                    <td className="px-4 py-4">{user.totalBookings}</td>
                    <td className="px-4 py-4">{user.confirmedBookings}</td>
                    <td className="px-4 py-4">{user.cancelledBookings}</td>
                    <td className="px-4 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => viewBookings(user)}
                        className="whitespace-nowrap rounded-lg border border-indigo-200 px-3 py-1.5 font-semibold text-indigo-700 hover:bg-indigo-50"
                      >
                        View Bookings
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-bookings-title"
            className="max-h-[85vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="customer-bookings-title" className="text-xl font-bold text-slate-900">
                  {selectedUser.name} bookings
                </h2>
                <p className="mt-1 text-sm text-slate-500">{selectedUser.email}</p>
              </div>
              <button
                type="button"
                aria-label="Close bookings"
                onClick={closeBookings}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
            {bookingsError && <div className="mt-5"><ErrorMessage error={bookingsError} /></div>}
            {bookingsLoading ? <LoadingIndicator label="Loading bookings..." /> :
              bookingsError ? null : userBookings.length === 0 ? (
                <div className="mt-5"><EmptyState title="No bookings found" /></div>
              ) : (
                <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200">
                  <table className="min-w-[700px] w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                      <tr>
                        <th scope="col" className="px-4 py-3">Event</th>
                        <th scope="col" className="px-4 py-3">Event date</th>
                        <th scope="col" className="px-4 py-3">Tickets</th>
                        <th scope="col" className="px-4 py-3">Total</th>
                        <th scope="col" className="px-4 py-3">Booked</th>
                        <th scope="col" className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {userBookings.map((booking) => (
                        <tr key={booking.id} className="border-b border-slate-100 last:border-0">
                          <td className="px-4 py-3">
                            {booking.event?.name || 'Event unavailable'}
                            <span className="block text-slate-500">{booking.event?.eventCode || ''}</span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">{formatEventDate(booking.event?.dateTime)}</td>
                          <td className="px-4 py-3">{booking.tickets}</td>
                          <td className="whitespace-nowrap px-4 py-3">{formatINR(booking.totalPrice)}</td>
                          <td className="whitespace-nowrap px-4 py-3">{formatEventDate(booking.bookedAt)}</td>
                          <td className="px-4 py-3">
                            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${bookingStatusClass(booking.status)}`}>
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
        </div>
      )}
    </main>
  );
}
