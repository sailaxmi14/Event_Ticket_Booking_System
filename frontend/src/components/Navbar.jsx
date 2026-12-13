import { useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef(null);
  const linkClass = ({ isActive }) =>
    `block w-full rounded-lg px-3 py-2 text-sm font-semibold md:w-auto ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`;

  function closeMenu() {
    setMenuOpen(false);
  }

  function handleLogout() {
    closeMenu();
    logout();
  }

  useEffect(() => {
    if (!menuOpen) return undefined;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        closeMenu();
        menuButtonRef.current?.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  function renderNavigationLinks() {
    if (isAuthenticated && user.role === 'admin') {
      return (
        <>
          <NavLink to="/admin" end className={linkClass} onClick={closeMenu}>Dashboard</NavLink>
          <NavLink to="/admin/events" end className={linkClass} onClick={closeMenu}>Manage Events</NavLink>
          <NavLink to="/admin/users" className={linkClass} onClick={closeMenu}>Manage Users</NavLink>
          <NavLink to="/admin/bookings" className={linkClass} onClick={closeMenu}>All Bookings</NavLink>
          <button type="button" onClick={handleLogout} className="w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-slate-600 hover:bg-slate-50 md:w-auto">
            Logout
          </button>
        </>
      );
    }

    if (isAuthenticated && user.role === 'customer') {
      return (
        <>
          <NavLink to="/events" className={linkClass} onClick={closeMenu}>Events</NavLink>
          <NavLink to="/my-bookings" className={linkClass} onClick={closeMenu}>My bookings</NavLink>
          <button type="button" onClick={handleLogout} className="w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-slate-600 hover:bg-slate-50 md:w-auto">
            Logout
          </button>
        </>
      );
    }

    return (
      <>
        <Link to="/login" onClick={closeMenu} className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">Login</Link>
        <Link to="/register" onClick={closeMenu} className="block rounded-lg px-3 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700">Register</Link>
      </>
    );
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="relative mx-auto flex max-w-7xl min-w-0 items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" onClick={closeMenu} className="shrink-0 text-xl font-bold tracking-tight text-indigo-700">EventHub</Link>
        <nav aria-label="Primary navigation" className="hidden items-center justify-end gap-1 md:flex">
          {renderNavigationLinks()}
        </nav>
        <button
          ref={menuButtonRef}
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation-menu"
          onClick={() => setMenuOpen((open) => !open)}
          className="inline-flex shrink-0 items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 md:hidden"
        >
          {menuOpen ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
        <nav
          id="mobile-navigation-menu"
          aria-label="Mobile navigation"
          hidden={!menuOpen}
          className="absolute inset-x-0 top-full z-50 border-t border-slate-200 bg-white px-4 py-3 shadow-lg md:hidden sm:px-6"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {renderNavigationLinks()}
          </div>
        </nav>
      </div>
    </header>
  );
}
