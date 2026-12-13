import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';

const lazyPageState = vi.hoisted(() => ({
  suspend: false,
  promise: null,
  resolve: null,
}));

vi.mock('../context/AuthContext.jsx', () => ({
  AuthProvider: ({ children }) => children,
}));

vi.mock('../components/Navbar.jsx', () => ({
  default: () => null,
}));

vi.mock('../routes/ProtectedRoute.jsx', async () => {
  const { createElement } = await import('react');
  const { Outlet } = await import('react-router-dom');
  return { default: () => createElement(Outlet) };
});

vi.mock('../routes/AdminRoute.jsx', async () => {
  const { createElement } = await import('react');
  const { Outlet } = await import('react-router-dom');
  return { default: () => createElement(Outlet) };
});

vi.mock('../routes/CustomerRoute.jsx', async () => {
  const { createElement } = await import('react');
  const { Outlet } = await import('react-router-dom');
  return { default: () => createElement(Outlet) };
});

vi.mock('../pages/admin/AdminUsersPage.jsx', () => ({
  default: function AdminUsersPageMock() {
    if (lazyPageState.suspend) {
      throw lazyPageState.promise;
    }

    return 'Admin users test page';
  },
}));

beforeEach(() => {
  window.history.replaceState({}, '', '/admin/users');
  lazyPageState.suspend = true;
  lazyPageState.promise = new Promise((resolve) => {
    lazyPageState.resolve = resolve;
  });
});

afterEach(() => {
  cleanup();
  window.history.replaceState({}, '', '/');
  lazyPageState.suspend = false;
});

describe('application route loading', () => {
  it('shows a loading status while a directly visited admin page is loading', async () => {
    render(<App />);

    expect(await screen.findByRole('status')).toHaveTextContent(/loading/i);

    await act(async () => {
      lazyPageState.suspend = false;
      lazyPageState.resolve();
      await lazyPageState.promise;
    });

    expect(await screen.findByText('Admin users test page')).toBeInTheDocument();
  });
});
