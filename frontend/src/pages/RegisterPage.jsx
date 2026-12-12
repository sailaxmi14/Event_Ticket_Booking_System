import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { register } from '../services/authService';
import ErrorMessage from '../components/ErrorMessage';
import PasswordInput from '../components/PasswordInput';

export default function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [pending, setPending] = useState(false);
  const navigate = useNavigate();

  async function submit(e) {
    e.preventDefault();
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Name is required.';
    if (!form.email.trim()) nextErrors.email = 'Email is required.';
    if (!form.password) nextErrors.password = 'Password is required.';
    if (form.password.length > 0 && form.password.length < 8) nextErrors.password = 'Password must be at least eight characters.';
    if (form.password !== form.confirmPassword) nextErrors.confirmPassword = 'Passwords do not match.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setPending(true);
    setServerError(null);
    try {
      await register({ name: form.name, email: form.email, password: form.password });
      navigate('/login', { replace: true, state: { registered: true } });
    } catch (caught) {
      setServerError(caught);
    } finally {
      setPending(false);
    }
  }

  function change(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md items-center px-4 py-12">
      <form onSubmit={submit} className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Create account</h1>
        {serverError && <div className="mt-4"><ErrorMessage error={serverError} /></div>}
        {[
          ['name', 'Name', 'text'],
          ['email', 'Email', 'email'],
        ].map(([field, label, type]) => (
          <label key={field} className="mt-4 block text-sm font-semibold text-slate-700">
            {label}
            <input type={type} value={form[field]} onChange={(e) => change(field, e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" />
            {errors[field] && <span className="mt-1 block text-sm text-red-600">{errors[field]}</span>}
          </label>
        ))}
        <PasswordInput
          id="register-password"
          label="Password"
          value={form.password}
          autoComplete="new-password"
          onChange={(e) => change('password', e.target.value)}
        />
        {errors.password && <span className="mt-1 block text-sm text-red-600">{errors.password}</span>}
        <PasswordInput
          id="register-confirm-password"
          label="Confirm password"
          value={form.confirmPassword}
          autoComplete="new-password"
          onChange={(e) => change('confirmPassword', e.target.value)}
        />
        {errors.confirmPassword && <span className="mt-1 block text-sm text-red-600">{errors.confirmPassword}</span>}
        <button disabled={pending} className="mt-5 w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
          {pending ? 'Creating...' : 'Create Account'}
        </button>
        <p className="mt-4 text-center text-sm text-slate-500">Already have an account? <Link to="/login" className="font-semibold text-indigo-600">Login</Link></p>
      </form>
    </main>
  );
}
