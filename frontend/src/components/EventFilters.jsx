export default function EventFilters({ filters, onChange, onSearch, onReset }) {
  function change(field, value) {
    onChange({ ...filters, [field]: value });
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input aria-label="Event name" placeholder="Event name" value={filters.name} onChange={(e) => change('name', e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input aria-label="Venue" placeholder="Venue" value={filters.venue} onChange={(e) => change('venue', e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <select aria-label="Category" value={filters.category} onChange={(e) => change('category', e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
          <option value="">All categories</option>
          {['Concert', 'Conference', 'Sports', 'Theatre', 'Other'].map((category) => <option key={category}>{category}</option>)}
        </select>
        <input aria-label="Minimum price" type="number" min="0" step="0.01" placeholder="Min price" value={filters.minPrice} onChange={(e) => change('minPrice', e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input aria-label="Start date" type="datetime-local" value={filters.startDate} onChange={(e) => change('startDate', e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input aria-label="End date" type="datetime-local" value={filters.endDate} onChange={(e) => change('endDate', e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input aria-label="Maximum price" type="number" min="0" step="0.01" placeholder="Max price" value={filters.maxPrice} onChange={(e) => change('maxPrice', e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <div className="flex gap-2">
          <button type="button" onClick={onSearch} className="flex-1 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Search</button>
          <button type="button" onClick={onReset} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">Reset</button>
        </div>
      </div>
    </div>
  );
}
