import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { login } from '../services/authService';
import ErrorMessage from '../components/ErrorMessage';

export default function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);
  const [validation, setValidation] = useState('');
  const { loginAuth } = useAuth();
  const navigate = useNavigate();

  async function submit(e) {
    e.preventDefault();
    if (!form.email || !form.password) {
      setValidation('Email and password are required.');
      return;
    }
    setValidation('');
    setPending(true);
    setError(null);
    try {
      const auth = await login(form);
      loginAuth(auth);
      navigate(auth.user.role === 'admin' ? '/admin' : '/events', { replace: true });
    } catch (caught) {
      setError(caught);
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md items-center px-4 py-12">
      <form onSubmit={submit} className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Welcome back</h1>
        <p className="mt-1 text-sm text-slate-500">Sign in to your EventHub account.</p>
        {(validation || error) && <div className="mt-4">{validation ? <p className="text-sm text-red-600">{validation}</p> : <ErrorMessage error={error} />}</div>}
        <label className="mt-5 block text-sm font-semibold text-slate-700">
          Email
          <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <label className="mt-4 block text-sm font-semibold text-slate-700">
          Password
          <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <button disabled={pending} className="mt-6 w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
          {pending ? 'Signing in...' : 'Login'}
        </button>
        <p className="mt-4 text-center text-sm text-slate-500">
          New to EventHub? <Link to="/register" className="font-semibold text-indigo-600">Create an account</Link>
        </p>
      </form>
    </main>
  );
}
