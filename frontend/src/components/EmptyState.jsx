export default function EmptyState({ title = 'No results', message }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
      {message && <p className="mt-2 text-sm text-slate-500">{message}</p>}
    </div>
  );
}
