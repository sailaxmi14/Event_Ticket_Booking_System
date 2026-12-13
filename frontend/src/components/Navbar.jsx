import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const linkClass = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="text-xl font-bold tracking-tight text-indigo-700">EventHub</Link>
        {isAuthenticated ? (
          <nav className="flex flex-wrap items-center justify-end gap-1">
            {user.role === 'admin' && (
              <>
                <NavLink to="/admin" end className={linkClass}>Dashboard</NavLink>
                <NavLink to="/admin/events" end className={linkClass}>Manage Events</NavLink>
                <NavLink to="/admin/users" className={linkClass}>Manage Users</NavLink>
                <NavLink to="/admin/bookings" className={linkClass}>All Bookings</NavLink>
              </>
            )}
            {user.role === 'customer' && (
              <>
                <NavLink to="/events" className={linkClass}>Events</NavLink>
                <NavLink to="/my-bookings" className={linkClass}>My bookings</NavLink>
              </>
            )}
            <button onClick={logout} className="ml-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">
              Logout
            </button>
          </nav>
        ) : (
          <nav className="flex gap-2">
            <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600">Login</Link>
            <Link to="/register" className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white">Register</Link>
          </nav>
        )}
      </div>
    </header>
  );
}
