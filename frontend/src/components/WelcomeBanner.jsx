import { useAuth } from '../context/AuthContext';

export default function WelcomeBanner({ description }) {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return null;

  const name = typeof user?.name === 'string' ? user.name.trim() : '';
  const firstName = name ? name.split(/\s+/)[0] : '';

  return (
    <section className="mb-6 rounded-2xl bg-indigo-50 px-5 py-5 sm:px-7">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
        {firstName ? `Hey ${firstName}, welcome to EventHub! 👋` : 'Welcome to EventHub!'}
      </h1>
      <p className="mt-2 text-sm text-slate-600 sm:text-base">{description}</p>
    </section>
  );
}
