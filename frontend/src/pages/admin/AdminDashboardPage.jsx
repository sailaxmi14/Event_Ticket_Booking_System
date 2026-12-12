import { Link } from 'react-router-dom';
import WelcomeBanner from '../../components/WelcomeBanner';

export default function AdminDashboardPage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <WelcomeBanner description="Manage your events, update event details and monitor seat availability." />
      <h1 className="text-3xl font-bold text-slate-900">Admin dashboard</h1>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <Link to="/admin/events" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:border-indigo-300">
          <h2 className="text-lg font-bold text-slate-900">Event management</h2>
          <p className="mt-2 text-sm text-slate-500">Create, edit, delete and add seats to upcoming events.</p>
        </Link>
        <Link to="/admin/users" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:border-indigo-300">
          <h2 className="text-lg font-bold text-slate-900">Manage users</h2>
          <p className="mt-2 text-sm text-slate-500">View registered customers and their booking history.</p>
        </Link>
        <Link to="/admin/bookings" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:border-indigo-300">
          <h2 className="text-lg font-bold text-slate-900">All bookings</h2>
          <p className="mt-2 text-sm text-slate-500">Review confirmed and cancelled booking records.</p>
        </Link>
      </div>
    </main>
  );
}
