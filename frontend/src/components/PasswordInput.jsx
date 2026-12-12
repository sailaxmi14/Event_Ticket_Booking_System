import { useState } from 'react';

export default function PasswordInput({ id, label, value, onChange, autoComplete }) {
  const [visible, setVisible] = useState(false);

  return (
    <label htmlFor={id} className="mt-4 block text-sm font-semibold text-slate-700">
      {label}
      <span className="relative mt-2 block">
        <input
          id={id}
          name={id}
          type={visible ? 'text' : 'password'}
          value={value}
          autoComplete={autoComplete}
          onChange={onChange}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-11"
        />
        <button
          type="button"
          aria-label={`${visible ? 'Hide' : 'Show'} ${label}`}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
          className="absolute inset-y-0 right-0 flex items-center rounded-r-lg px-3 text-slate-500 hover:text-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600"
        >
          {visible ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
              <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8" />
              <path d="M9.9 5.2A10.7 10.7 0 0112 5c5.2 0 8.6 4.1 9.5 6-.4.8-1.3 2-2.7 3.2M6.2 6.2C4.1 7.5 2.9 9.5 2.5 11c.9 1.9 4.3 6 9.5 6 1.1 0 2.1-.2 3-.5" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
              <path d="M2.5 12s3.4-7 9.5-7 9.5 7 9.5 7-3.4 7-9.5 7-9.5-7-9.5-7z" />
              <circle cx="12" cy="12" r="2.7" />
            </svg>
          )}
        </button>
      </span>
    </label>
  );
}
