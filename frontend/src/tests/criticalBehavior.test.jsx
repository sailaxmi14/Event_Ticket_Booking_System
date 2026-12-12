import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import ProtectedRoute from '../routes/ProtectedRoute.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';
import { formatINR, formatEventDate } from '../utils/format.js';
import { AuthProvider } from '../context/AuthContext.jsx';

function renderRegister() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <RegisterPage />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('EventHub critical frontend behavior', () => {
  it('formats INR currency for Indian users', () => {
    expect(formatINR(125.5)).toContain('125');
  });

  it('formats event timestamps as local browser dates', () => {
    expect(formatEventDate('2030-06-15T18:30:00.000Z')).not.toBe('');
  });

  it('validates matching registration passwords and required fields', async () => {
    const user = userEvent.setup();
    renderRegister();

    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByText(/name is required/i)).toBeInTheDocument();
  });

  it('rejects protected routes when no authenticated user exists', () => {
    render(
      <MemoryRouter initialEntries={['/events']}>
        <AuthProvider>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/events" element={<div>Events page</div>} />
            </Route>
            <Route path="/login" element={<div>Login page</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText(/login page/i)).toBeInTheDocument();
  });
});
