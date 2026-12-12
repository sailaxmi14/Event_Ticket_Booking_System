export default function ErrorMessage({ error }) {
  if (!error) return null;
  const message = error?.response?.data?.error?.message || error?.message || 'Something went wrong.';
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
      {message}
    </div>
  );
}
