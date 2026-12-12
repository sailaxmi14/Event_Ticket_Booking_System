import { useEffect, useState } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthProvider, useAuth } from '../context/AuthContext.jsx';
import ProtectedRoute from '../routes/ProtectedRoute.jsx';
import CustomerRoute from '../routes/CustomerRoute.jsx';

const admin = { id: 'admin-1', name: 'Morgan Admin', email: 'morgan@example.com', role: 'admin' };
const customer = { id: 'customer-1', name: 'Avery Customer', email: 'avery@example.com', role: 'customer' };

afterEach(cleanup);

function SessionSetup({ user, children }) {
  const { loginAuth } = useAuth();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loginAuth({ token: 'test-token', user });
    setReady(true);
  }, []);
  return ready ? children : null;
}

function renderRoute(user) {
  return render(
    <MemoryRouter initialEntries={['/my-bookings']}>
      <AuthProvider>
        <SessionSetup user={user}>
          <Routes>
            <Route path="/events" element={<p>Event dashboard</p>} />
            <Route element={<ProtectedRoute />}>
              <Route element={<CustomerRoute />}>
                <Route path="/my-bookings" element={<p>Customer booking history</p>} />
              </Route>
            </Route>
          </Routes>
        </SessionSetup>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('customer-only booking route', () => {
  it('allows customer access to My Bookings', async () => {
    renderRoute(customer);

    expect(await screen.findByText('Customer booking history')).toBeInTheDocument();
  });

  it('redirects admins away from My Bookings', async () => {
    renderRoute(admin);

    expect(await screen.findByText('Event dashboard')).toBeInTheDocument();
    expect(screen.queryByText('Customer booking history')).not.toBeInTheDocument();
  });
});
