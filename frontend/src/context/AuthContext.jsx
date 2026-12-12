import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { setAccessToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);

  function loginAuth(auth) {
    setToken(auth.token);
    setUser(auth.user);
    setAccessToken(auth.token);
  }

  function logout() {
    setToken(null);
    setUser(null);
    setAccessToken(null);
  }

  useEffect(() => {
    const handleUnauthorized = () => logout();
    window.addEventListener('eventhub:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('eventhub:unauthorized', handleUnauthorized);
  }, []);

  const value = useMemo(
    () => ({ token, user, loginAuth, logout, isAuthenticated: Boolean(token && user) }),
    [token, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
